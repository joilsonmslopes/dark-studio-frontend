import { useEffect, useRef, useState } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { Search, Upload } from 'lucide-react'
import { sceneApi, scenesUrl, type Candidate, type Choice, type SceneView } from './sceneApi'
import { ApiError, type VideoJob } from './videoApi'

const api = sceneApi()
const message = (e: unknown) => e instanceof ApiError ? e.message : 'Não foi possível concluir a operação.'

type Props = {
  id: string
  title: string
  onClose: () => void
  onCreated: (job: VideoJob) => void
}

export default function SceneReview({ id, title, onClose, onCreated }: Props) {
  const [scenes, setScenes] = useState<SceneView[]>([])
  const [current, setCurrent] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    api.list(id, controller.signal).then(items => {
      if (!controller.signal.aborted) setScenes(items)
    }).catch(e => { if (!controller.signal.aborted) setError(message(e)) })
    return () => controller.abort()
  }, [id])

  return <Dialog
    open
    fullWidth
    maxWidth="md"
    aria-labelledby="images-title"
    onClose={saving ? undefined : onClose}
  >
    <DialogTitle id="images-title">Revisar imagens</DialogTitle>
    <DialogContent>
      <p className="generationTitle">{title}</p>
      {error && <p role="alert">{error}</p>}
      {!error && !scenes.length && <p role="status">Carregando cenas…</p>}
      <div className="sceneStrip">
        {scenes.map((s, i) => <button
          key={s.number}
          type="button"
          aria-label={'Cena ' + s.number}
          aria-pressed={current === i}
          disabled={saving}
          onClick={() => setCurrent(i)}
        >
          <img
            src={scenesUrl(id) + '/' + s.number + '/image'}
            alt=""
          />
          {String(s.number).padStart(2, '0')}
        </button>)}
      </div>
      {scenes[current] && <Replacement
        key={current}
        scene={scenes[current]}
        id={id}
        saving={saving}
        setSaving={setSaving}
        onCreated={onCreated}
      />}
    </DialogContent>
    <DialogActions>
      <Button
        disabled={saving}
        onClick={onClose}
      >Voltar</Button>
    </DialogActions>
  </Dialog>
}

type ReplacementProps = Pick<Props, 'id' | 'onCreated'> & {
  scene: SceneView
  saving: boolean
  setSaving: (value: boolean) => void
}

function Replacement({ scene, id, saving, setSaving, onCreated }: ReplacementProps) {
  const [query, setQuery] = useState(scene.keywords[0] ?? '')
  const [results, setResults] = useState<Candidate[]>()
  const [choice, setChoice] = useState<Choice>()
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  useEffect(() => () => {
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview)
  }, [preview])

  function upload(file?: File) {
    if (!file) return
    setChoice(undefined)
    setPreview('')
    setResults(undefined)
    if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > 8 * 1024 * 1024) {
      setError('Escolha um JPEG ou PNG de até 8 MB.')
      return
    }
    setError('')
    setPreview(URL.createObjectURL(file))
    setChoice({ file, author: '' })
  }

  async function search() {
    if (pending.current || !query.trim()) return
    const controller = new AbortController()
    pending.current = controller
    setSearching(true)
    setError('')
    setChoice(undefined)
    setPreview('')
    setResults(undefined)
    try {
      const items = await api.search(id, scene.number, query.trim(), controller.signal)
      if (!controller.signal.aborted) setResults(items)
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e))
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setSearching(false)
    }
  }

  async function save() {
    if (!choice || !confirm || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setSaving(true)
    setError('')
    try {
      const job = await api.revise(id, scene.number, choice, controller.signal)
      if (!controller.signal.aborted) onCreated(job)
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(message(e))
        setSaving(false)
        setConfirm(false)
      }
    } finally {
      pending.current = null
    }
  }

  return <div className="sceneReview">
    <div className="sceneCompare">
      <figure>
        <img
          src={scenesUrl(id) + '/' + scene.number + '/image'}
          alt="Imagem atual"
        />
        <figcaption>Atual · {scene.provider}</figcaption>
      </figure>
      {preview && <figure>
        <img
          src={preview}
          referrerPolicy="no-referrer"
          alt="Nova imagem"
          onError={() => {
            setError('Não foi possível abrir esta imagem.')
            setPreview('')
            setChoice(undefined)
          }}
        />
        <figcaption>Nova imagem</figcaption>
      </figure>}
    </div>
    <div className="sceneOptions">
      <strong>Cena {scene.number}</strong>
      <p>{scene.narration}</p>
      <input
        hidden
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        onChange={event => {
          upload(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <Button
        variant="outlined"
        startIcon={<Upload size={16} />}
        disabled={searching || saving}
        onClick={() => input.current?.click()}
      >Importar imagem</Button>
      <small>JPEG ou PNG de até 8 MB e 16 megapixels. Use apenas imagens autorizadas.</small>
      {choice && 'file' in choice && <TextField
        label="Crédito da imagem (opcional)"
        size="small"
        value={choice.author}
        slotProps={{ htmlInput: { maxLength: 120 } }}
        onChange={e => setChoice({ ...choice, author: e.target.value })}
      />}
      <form
        className="lookup"
        onSubmit={event => { event.preventDefault(); void search() }}
      >
        <TextField
          label="Buscar no Pixabay"
          value={query}
          size="small"
          fullWidth
          disabled={searching || saving}
          slotProps={{ htmlInput: { maxLength: 100 } }}
          onChange={e => {
            setQuery(e.target.value)
            setResults(undefined)
            if (choice && 'imageId' in choice) {
              setChoice(undefined)
              setPreview('')
            }
          }}
        />
        <Button
          type="submit"
          disabled={!query.trim() || searching || saving}
          startIcon={<Search size={16} />}
        >{searching ? 'Buscando…' : 'Buscar'}</Button>
      </form>
      {results?.length === 0 && <p role="status">Sem outras imagens verticais. Tente outro termo.</p>}
      {results && <div className="sceneStrip">
        {results.map(item => <button
          key={item.id}
          type="button"
          disabled={saving}
          aria-pressed={preview === item.preview}
          onClick={() => {
            setPreview(item.preview)
            setChoice({ query: query.trim(), imageId: item.id })
            setError('')
          }}
        >
          <img
            src={item.preview}
            referrerPolicy="no-referrer"
            alt={'Foto de ' + item.author}
          />
          {item.author}
        </button>)}
      </div>}
      {error && <p role="alert">{error}</p>}
      <Button
        variant="contained"
        disabled={!choice || searching || saving}
        onClick={() => setConfirm(true)}
      >Salvar nova versão</Button>
    </div>
    <Dialog
      open={confirm}
      onClose={saving ? undefined : () => setConfirm(false)}
      aria-labelledby="revision-title"
      maxWidth="xs"
    >
      <DialogTitle id="revision-title">Substituir a imagem da cena {scene.number}?</DialogTitle>
      <DialogContent>
        <p className="info">O original será mantido. A nova versão reutilizará o áudio e as demais cenas, sem gerar outra narração.</p>
        {choice && 'file' in choice && <p className="info">Ao confirmar, você declara que tem autorização para usar esta imagem.</p>}
      </DialogContent>
      <DialogActions>
        <Button
          disabled={saving}
          onClick={() => setConfirm(false)}
        >Cancelar</Button>
        <Button
          variant="contained"
          disabled={saving}
          onClick={save}
        >{saving ? 'Salvando…' : 'Confirmar e renderizar'}</Button>
      </DialogActions>
    </Dialog>
  </div>
}
