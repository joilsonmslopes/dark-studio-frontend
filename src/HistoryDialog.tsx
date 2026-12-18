import { useState } from 'react'
import { Button, Dialog, DialogContent, DialogTitle, IconButton, TextField } from '@mui/material'
import { Film, Trash2, X } from 'lucide-react'
import { isVideoId } from './videoApi'
import type { Production } from './history'

type Props = {
  entries: Production[]
  onOpen: (item: Production) => void
  onRemove: (id: string) => void
  onClose: () => void
}

export default function HistoryDialog({ entries, onOpen, onRemove, onClose }: Props) {
  const [value, setValue] = useState('')
  const id = value.trim().toLowerCase()
  return <Dialog
    open
    fullWidth
    maxWidth="sm"
    onClose={onClose}
    aria-labelledby="history-title"
  >
    <DialogTitle id="history-title">Histórico local
      <IconButton
        aria-label="Fechar"
        onClick={onClose}
        sx={{ float: 'right' }}
      ><X /></IconButton>
    </DialogTitle>
    <DialogContent>
      <p className="info">Este navegador guarda títulos e IDs. Após reiniciar a API, pode ser necessário reprocessar o vídeo com os arquivos locais.</p>
      <form
        className="lookup"
        onSubmit={event => {
          event.preventDefault()
          if (isVideoId(id)) onOpen(entries.find(item => item.id === id) ?? { id, title: 'Vídeo local · ' + id.slice(0, 8) })
        }}
      >
        <TextField
          label="ID do vídeo"
          size="small"
          fullWidth
          value={value}
          onChange={event => setValue(event.target.value)}
          error={!!id && !isVideoId(id)}
          helperText={id && !isVideoId(id) ? 'Informe um UUID válido.' : ''}
        />
        <Button
          type="submit"
          variant="outlined"
          disabled={!isVideoId(id)}
        >Consultar</Button>
      </form>
      {!entries.length && <div className="empty"><Film />Nenhum vídeo registrado neste navegador.</div>}
      {entries.map(item => <div
        className="historyRow"
        key={item.id}
      >
        <Button
          startIcon={<Film />}
          onClick={() => onOpen(item)}
        ><span>{item.title}<small>{item.id}</small></span></Button>
        <IconButton
          aria-label={'Remover do histórico local: ' + item.title}
          title="Remover apenas do histórico"
          onClick={() => onRemove(item.id)}
        ><Trash2 size={17} /></IconButton>
      </div>)}
    </DialogContent>
  </Dialog>
}
