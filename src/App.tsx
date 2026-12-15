import { useRef, useState } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Snackbar, ThemeProvider, Tooltip, createTheme } from '@mui/material'
import { ArrowRight, Braces, CheckCircle2, CircleHelp, Copy, Download, FileJson, Film, ListVideo, Maximize2, Minimize2, Music2, Scan, Sparkles, TextAlignStart, Trash2, Upload, X } from 'lucide-react'
import CodeMirror, { EditorView } from '@uiw/react-codemirror'
import { json } from '@codemirror/lang-json'
import { example, effects, moods, validate, type Script } from './script'
import OceanArt from './OceanArt'

const theme = createTheme({
  palette: { mode: 'dark', primary: { main: '#b39aff' }, background: { paper: '#191a22' } },
  typography: { fontFamily: '"Inter Variable", sans-serif', button: { textTransform: 'none', fontWeight: 600 } },
  shape: { borderRadius: 10 },
  components: { MuiButton: { defaultProps: { disableElevation: true } } },
})
const extensions = [json(), EditorView.lineWrapping, EditorView.contentAttributes.of({ 'aria-label': 'Roteiro JSON' })]
const setup = { foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false, autocompletion: false }
const initial = JSON.stringify(example, null, 2)
const icons = { ZOOM_IN: Maximize2, ZOOM_OUT: Minimize2, STATIC: Scan }

function Preview({ script }: { script: Script }) {
  return <>
    <div className="summary">
      <h3>{script.title}</h3>
      <div className="details"><Music2 /> {moods[script.musicMood]} <i /> Português (BR)</div>
    </div>
    <ol>
      {script.scenes.map((scene, index) => {
        const Icon = icons[scene.effect]
        const illustration = example.scenes.findIndex(item => item.narration === scene.narration)
        return <li key={index}>
          {illustration >= 0 ? <OceanArt scene={illustration} /> : <div className="still"><Film /></div>}
          <div className="story">
            <div className="sceneTitle">Cena {String(index + 1).padStart(2, '0')} <span><Icon />{effects[scene.effect]}</span></div>
            <p>{scene.narration}</p>
            <div className="tags">{scene.mediaKeywords.map((tag, i) => <span key={i}>{tag}</span>)}</div>
          </div>
        </li>
      })}
    </ol>
  </>
}

export default function App() {
  const [text, setText] = useState(initial)
  const [modal, setModal] = useState<'guide' | 'review' | 'example' | 'clear' | null>(null)
  const [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const result = validate(text)
  const valid = 'script' in result
  const close = () => setModal(null)

  async function importFile(file?: File) {
    if (!file) return
    try {
      if (file.size > 1024 * 1024) return setNotice('Escolha um JSON com até 1 MB.')
      const value = await file.text()
      if (text && text !== initial && !window.confirm('Substituir o roteiro atual pelo arquivo selecionado?')) return
      setText(value)
    } catch { setNotice('Não foi possível ler o arquivo.') }
  }

  function download() {
    if (!valid) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(result.script, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'roteiro.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    close()
  }

  return <ThemeProvider theme={theme}>
    <header><div className="wrap nav">
      <div className="brand"><img
        src="/favicon.svg"
        alt=""
      />Dark Studio</div>
      <div className="navEnd">
        <span className="local"><i />Modo local</span>
        <Button
          startIcon={<CircleHelp />}
          onClick={() => setModal('guide')}
        >Ajuda</Button>
      </div>
    </div></header>
    <main className="wrap">
      <div className="heading">
        <div><h1>Novo vídeo</h1><p>Edite o roteiro em JSON e confira a sequência das cenas.</p></div>
        <input
          hidden
          type="file"
          ref={input}
          accept=".json,application/json"
          onChange={event => {
            void importFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <Button
          className="outline"
          variant="outlined"
          startIcon={<Upload />}
          onClick={() => input.current?.click()}
        >Importar JSON</Button>
      </div>
      <div className="workspace">
        <section className="editor panel">
          <div className="bar">
            <h2><Braces />Roteiro JSON</h2>
            <div className="tools">
              <Button
                size="small"
                startIcon={<Sparkles />}
                onClick={() => text && text !== initial ? setModal('example') : setText(initial)}
              >Exemplo</Button>
              <Tooltip title="Formatar JSON"><IconButton
                aria-label="Formatar JSON"
                onClick={() => {
                  try { setText(JSON.stringify(JSON.parse(text), null, 2)) }
                  catch { setNotice('Corrija a sintaxe antes de formatar.') }
                }}
              ><TextAlignStart /></IconButton></Tooltip>
              <Tooltip title="Copiar"><IconButton
                aria-label="Copiar roteiro"
                onClick={async () => {
                  try { await navigator.clipboard.writeText(text); setNotice('Roteiro copiado.') }
                  catch { setNotice('Selecione o texto no editor para copiar.') }
                }}
              ><Copy /></IconButton></Tooltip>
              <Tooltip title="Limpar"><IconButton
                aria-label="Limpar roteiro"
                onClick={() => setModal('clear')}
              ><Trash2 /></IconButton></Tooltip>
            </div>
          </div>
          <CodeMirror
            value={text}
            onChange={setText}
            theme="dark"
            height="100%"
            basicSetup={setup}
            extensions={extensions}
            placeholder="Cole seu roteiro JSON aqui…"
            indentWithTab={false}
          />
          <div
            className="status"
            role="status"
          >{valid ? <><span><CheckCircle2 />Roteiro válido</span><small>{result.count.toLocaleString('pt-BR')} / 2.000 caracteres</small></> : <strong>{result.error}</strong>}</div>
        </section>
        <section className="preview panel">
          <div className="bar">
            <h2><ListVideo />Prévia das cenas</h2>
            {valid && <span className="badge">{result.script.scenes.length} {result.script.scenes.length === 1 ? 'cena' : 'cenas'}</span>}
          </div>
          <div className="scroll">{valid ? <Preview script={result.script} /> :
            <div className="empty"><FileJson />A prévia aparecerá quando o roteiro for válido.</div>}</div>
        </section>
      </div>
      <footer>
        <span><Film />Vertical 9:16 <i /> 1080 × 1920 <i /> 30 fps</span>
        <Button
          className="primary"
          variant="contained"
          endIcon={<ArrowRight />}
          disabled={!valid}
          onClick={() => setModal('review')}
        >Revisar roteiro</Button>
      </footer>
    </main>
    <Dialog
      open={modal !== null}
      transitionDuration={{ exit: 0 }}
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="dialog-title"
    >
      <DialogTitle id="dialog-title">{modal === 'guide' ? 'Como preparar o roteiro' : modal === 'review' ? 'Revisar roteiro' : modal === 'clear' ? 'Limpar roteiro?' : 'Carregar exemplo?'}
        <IconButton
          aria-label="Fechar"
          onClick={close}
          sx={{ float: 'right' }}
        ><X /></IconButton>
      </DialogTitle>
      <DialogContent>
        {modal === 'guide' ? <div className="guide">
          <p>Importe um JSON ou edite o exemplo. Use um título, idioma pt-BR e de 1 a 10 cenas. Cada cena aceita até 1.000 caracteres de narração e de 1 a 5 palavras-chave.</p>
          <p>Escolha um efeito (ZOOM_IN, ZOOM_OUT ou STATIC) e um estilo de música ({Object.keys(moods).join(', ')}).</p>
          <p>As ilustrações do exemplo são indicativas. A revisão e o download ficam no navegador. Salve o JSON antes de sair.</p>
        </div> : modal === 'review' && valid ? <>
          <p className="info">Confira a narração antes de baixar o JSON. Esta etapa não gera vídeo nem consome créditos.</p>
          <Preview script={result.script} />
        </> : <p>O texto atual será substituído. Salve uma cópia se quiser mantê-lo.</p>}
      </DialogContent>
      <DialogActions sx={{ padding: 2 }}>
        <Button onClick={close}>{modal === 'guide' ? 'Entendi' : 'Voltar'}</Button>
        {modal === 'review' ? <Button
          variant="contained"
          startIcon={<Download />}
          onClick={download}
        >Baixar JSON</Button> : (modal === 'example' || modal === 'clear') && <Button
          variant="contained"
          onClick={() => { setText(modal === 'example' ? initial : ''); close() }}
        >{modal === 'clear' ? 'Limpar' : 'Carregar exemplo'}</Button>}
      </DialogActions>
    </Dialog>
    <Snackbar
      open={!!notice}
      message={notice}
      onClose={() => setNotice('')}
      autoHideDuration={3000}
    />
  </ThemeProvider>
}
