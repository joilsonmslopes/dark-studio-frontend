import { useEffect, useRef } from 'react'
import { Button, CircularProgress } from '@mui/material'
import { CircleAlert, CircleCheck } from 'lucide-react'
import type { Generation } from './generation'

type Props = {
  state: Exclude<Generation, { phase: 'idle' | 'confirm' }>
  onResume: () => void
  onDismiss: () => void
}

export default function GenerationStatus({ state, onResume, onDismiss }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const status = state.phase === 'job' ? state.job.status : undefined
  const failed = status === 'FAILED' || state.phase === 'error'
  const done = status === 'COMPLETED' || failed
  useEffect(() => { panel.current?.scrollIntoView({ block: 'nearest' }) }, [done])
  const resume = state.phase === 'error' && !!state.id
  const labels = {
    PENDING: 'Na fila de geração',
    PROCESSING: 'Processando vídeo',
    COMPLETED: 'Vídeo gerado com sucesso',
    FAILED: 'A geração do vídeo falhou',
  }
  const heading = status ? labels[status] : state.phase === 'error'
    ? (resume ? 'Acompanhamento interrompido' : 'Não foi possível confirmar o envio')
    : state.phase === 'checking' ? 'Consultando a API…' : 'Enviando roteiro…'

  return <div
    ref={panel}
    className={'generation ' + (failed ? 'problem' : done ? 'success' : '')}
  >
    {failed ? <CircleAlert /> : done ? <CircleCheck /> : <CircularProgress size={22} />}
    <div role={failed ? 'alert' : 'status'}>
      <strong>{heading}</strong>
      <p>{state.title}</p>
      {state.phase === 'error' && <p>{state.message}</p>}
      {resume && <p>O vídeo pode continuar em processamento. Retomar a consulta não gera outro vídeo.</p>}
      {status === 'FAILED' && <p>Confira os registros locais da API antes de tentar novamente.</p>}
      {!done && <p>Mantenha esta aba aberta para acompanhar.</p>}
    </div>
    {done && <div className="generationActions">
      <Button onClick={onDismiss}>{resume ? 'Encerrar acompanhamento' : 'Voltar ao roteiro'}</Button>
      {resume && <Button
        variant="outlined"
        onClick={onResume}
      >Retomar consulta</Button>}
    </div>}
  </div>
}
