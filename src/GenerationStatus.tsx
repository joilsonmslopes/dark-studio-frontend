import { useEffect, useRef, useState } from 'react'
import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import { CircleAlert, Download, RefreshCw } from 'lucide-react'
import { fileUrl, type VideoJob } from './videoApi'
import SceneReview from './SceneReview'
import type { Generation } from './generation'

type Props = {
  state: Exclude<Generation, { phase: 'idle' | 'confirm' }>
  onResume: () => void
  onRender: () => void
  onRevision: (job: VideoJob) => void
  onDismiss: () => void
}

export default function GenerationStatus({ state, onResume, onRender, onRevision, onDismiss }: Props) {
  const [review, setReview] = useState(false)
  const [playbackError, setPlaybackError] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const status = state.phase === 'job' ? state.job.status : undefined
  const failed = status === 'FAILED' || state.phase === 'error'
  const done = status === 'COMPLETED' || failed
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }) }, [done, confirm, status])
  const resume = state.phase === 'error' && !!state.id
  const labels = {
    PENDING: 'Na fila de geração',
    PROCESSING: 'Processando vídeo',
    COMPLETED: 'Vídeo concluído',
    FAILED: 'O processamento do vídeo falhou',
  }
  const heading = status ? labels[status] : state.phase === 'error'
    ? (state.missing ? 'Vídeo indisponível na API' : resume ? 'Acompanhamento interrompido' : 'Não foi possível confirmar o envio')
    : state.phase === 'checking' ? 'Consultando a API…' : state.phase === 'rendering'
      ? 'Solicitando reprocessamento…' : 'Enviando roteiro…'

  const sourceId = state.phase === 'job' && state.job.status === 'COMPLETED' ? state.job.id
    : state.phase === 'error' && state.missing ? state.id : undefined
  if (review && sourceId) return <SceneReview
    id={sourceId}
    title={state.title}
    onClose={() => setReview(false)}
    onCreated={job => {
      setReview(false)
      setPlaybackError(false)
      onRevision(job)
    }}
  />
  const images = sourceId && <Button
    variant="outlined"
    onClick={() => setReview(true)}
  >Revisar imagens</Button>
  const renderButton = <Button
    startIcon={<RefreshCw />}
    onClick={() => setConfirm(true)}
  >Reprocessar</Button>
  if (confirm) return <Dialog
    open
    maxWidth="xs"
    onClose={() => setConfirm(false)}
    aria-labelledby="render-title"
  >
    <DialogTitle id="render-title">Reprocessar vídeo?</DialogTitle>
    <DialogContent>
      <p className="generationTitle">{state.title}</p>
      <p className="info">A API usará o roteiro, as imagens e a narração já salvos, sem consumir créditos. Se o processamento terminar com sucesso, o novo MP4 substituirá o anterior.</p>
    </DialogContent>
    <DialogActions>
      <Button
        autoFocus
        onClick={() => setConfirm(false)}
      >Cancelar</Button>
      <Button
        variant="contained"
        onClick={() => {
          setConfirm(false)
          setPlaybackError(false)
          onRender()
        }}
      >Confirmar</Button>
    </DialogActions>
  </Dialog>

  if (state.phase === 'job' && state.job.status === 'COMPLETED') {
    const url = fileUrl(state.job.id)
    return <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={onDismiss}
      aria-labelledby="video-title"
    >
      <DialogTitle id="video-title">Revisar vídeo</DialogTitle>
      <DialogContent>
        <p className="generationTitle">{state.title}</p>
        {playbackError ? <p role="alert">Não foi possível reproduzir o MP4. Confira o arquivo e a conexão com a API.</p>
          : <video
            className="player"
            controls
            playsInline
            preload="metadata"
            aria-label={state.title}
            src={url}
            onError={() => setPlaybackError(true)}
          />}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', padding: 2, gap: 1 }}>
        <Button onClick={onDismiss}>Voltar ao roteiro</Button>
        {images}
        {renderButton}
        <Button
          href={url}
          download
          variant="contained"
          startIcon={<Download />}
        >Baixar MP4</Button>
      </DialogActions>
    </Dialog>
  }

  return <div
    ref={panel}
    className={'generation ' + (failed ? 'problem' : done ? 'success' : '')}
  >
    {failed ? <CircleAlert /> : <CircularProgress size={22} />}
    <div role={failed ? 'alert' : 'status'}>
      <strong>{heading}</strong>
      <p>{state.title}</p>
      {state.phase === 'error' && <p>{state.message}</p>}
      {resume && <p>{state.missing ? 'Se os arquivos ainda existirem, você pode reprocessar sem gerar outra narração.' : 'Retomar a consulta verifica o estado sem enviar outro pedido.'}</p>}
      {status === 'FAILED' && <p>Confira os registros locais da API antes de tentar novamente.</p>}
      {!done && <p>Mantenha esta aba aberta para acompanhar.</p>}
    </div>
    {(done || status) && <div className="generationActions">
      {images}
      {(status === 'FAILED' || (state.phase === 'error' && state.missing)) && renderButton}
      <Button onClick={onDismiss}>{resume || !done ? 'Encerrar acompanhamento' : 'Voltar ao roteiro'}</Button>
      {resume && <Button
        variant="outlined"
        onClick={onResume}
      >Retomar consulta</Button>}
    </div>}
  </div>
}
