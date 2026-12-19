# Dark Studio — frontend

## Revisar imagens de um vídeo salvo

Abra o vídeo pelo histórico ou consulte o ID. Em **Revisar imagens**, escolha a cena e compare a imagem atual com uma nova. Use **Importar imagem** para JPEG ou PNG de até 8 MB e 16 megapixels. Informe o crédito se disponível e use apenas arquivos autorizados. A opção **Buscar** envia o termo ao Pixabay quando necessário e pode carregar prévias externas.

Selecione **Salvar nova versão** e confirme a renderização. Cada troca cria um vídeo independente no histórico e ocupa espaço adicional. A revisão reutiliza o roteiro salvo, a narração e as demais cenas. Alterações no editor não entram nessa cópia. Para trocar outra imagem, abra a nova versão. Após reiniciar a API, a revisão ainda pode estar disponível mesmo quando a consulta do job retorna 404.

Editor local de roteiros e acompanhamento da geração de vídeos verticais. O projeto fica em `dark-studio-frontend/`, ao lado de `dark-studio-api/`. É possível editar e baixar o roteiro sem o servidor Java.

## Execução

Use Node.js 26.13.0 e npm 11.20.0, versões verificadas no desenvolvimento. Na pasta deste projeto, execute `npm ci` para instalar as dependências do lockfile e `npm run dev` para iniciar o Vite. Abra o endereço local exibido no terminal, normalmente http://127.0.0.1:5173/. No PowerShell, use `npm.cmd` caso a execução de scripts esteja restrita.

## Uso

Edite o exemplo ou importe um arquivo JSON de até 1 MB. O editor mostra a primeira inconsistência encontrada e a contagem de caracteres da narração. Quando o roteiro estiver válido, selecione **Revisar roteiro** e **Baixar JSON**. As ilustrações do exemplo são demonstrativas. Salve o arquivo antes de recarregar ou sair da página.

Para gerar vídeos, inicie a API Spring Boot na pasta irmã com Java 21, FFmpeg, FFprobe e as variáveis dos fornecedores configuradas no backend. O Vite encaminha `/api` para `http://127.0.0.1:8080` em desenvolvimento. Em uma hospedagem estática, o servidor também precisará encaminhar essa rota. Mantenha segredos exclusivamente no backend.

Em **Revisar roteiro**, escolha **Gerar vídeo** e confira o total de caracteres. **Confirmar geração** envia o roteiro e pode consumir créditos da ElevenLabs. O navegador envia um único POST por confirmação. Se o envio ficar sem resposta, confira a API antes de gerar novamente.

O acompanhamento consulta o estado até a conclusão ou falha. **Retomar consulta** usa apenas GET. Encerrar o acompanhamento não cancela o processamento na API. Quando o vídeo estiver pronto, confira o resultado no player vertical e use **Baixar MP4**.

## Transições de entrada

Na **Prévia das cenas**, escolha **Entrada** a partir da segunda cena. O seletor atualiza o JSON do editor. Confira as escolhas em **Revisar roteiro** e use **Baixar JSON** para guardar as mudanças. A prévia é textual. O efeito visual aparece no MP4 renderizado.

- **Corte direto** é o padrão de roteiros antigos. Ao voltar para corte, o editor remove a duração.
- **Fusão suave** e **Dissolução** usam 0,5 s por padrão. **Fade para preto** usa 0,6 s.
- **Automática** segue o estilo musical e a posição da cena. Pode resultar em corte direto.

Os valores de `transition` são `CUT`, `FADE`, `DISSOLVE`, `FADE_BLACK` e `AUTO`. Para ajustar além das opções do seletor, edite `transitionDuration` no JSON entre 0.1 e 1.5 segundo. A API encurta efeitos em cenas curtas. O movimento `effect` continua independente. Reprocessar pelo histórico usa o roteiro já salvo no servidor. Gerar com o roteiro do editor pode consumir créditos.

## Histórico e reprocessamento

Após a primeira resposta válida de um job, **Histórico** guarda apenas o ID e o título no localStorage da origem atual. Use o mesmo navegador, perfil, endereço e porta para reencontrá-los. Em máquinas compartilhadas, remova registros privados pelo ícone de lixeira. Essa ação mantém os arquivos no servidor. Com armazenamento bloqueado ou ilegível, os novos registros ficam apenas na aba atual.

Selecione uma entrada para consultar a API ou informe o UUID da pasta em `storage/videos/<uuid>/` da API. Como o contrato não retorna o título, vídeos consultados manualmente recebem um nome abreviado. O servidor mantém os estados em memória e pode responder 404 após reiniciar.

**Reprocessar** está disponível após esse 404, uma falha de processamento ou na revisão. Confirme somente se quiser substituir o MP4 ao concluir. A API reutiliza o roteiro salvo, imagens, alinhamento e áudio locais, sem chamar os fornecedores. Alterações no editor não afetam esse processo. Se os arquivos estiverem ausentes, recupere-os antes de tentar novamente.

## Verificações

Para validar com o cache local do npm já preenchido, use `npm ci --offline --no-audit --no-fund` em um checkout limpo. O comando reinstala as dependências do lockfile. Os testes abaixo dispensam a API em execução e as credenciais. Para a execução normal, consulte também o README da API na pasta irmã.

- `npm test` executa os testes de validação, confirmação, acompanhamento, histórico e reprocessamento com o executor nativo do Node e HTTP simulado. Inclui resposta atrasada ao trocar de vídeo e exigência de nova confirmação após fila cheia.
- `npm run lint` executa o Oxlint.
- `npm run build` verifica os tipos e gera a aplicação em `dist/`.
- `npm run preview` serve a compilação localmente.

O código da interface fica em `src/App.tsx`, as ilustrações em `src/OceanArt.tsx`, o contrato e as regras em `src/script.ts` e os estilos em `src/index.css`. Mantenha o `package-lock.json` junto ao projeto.
