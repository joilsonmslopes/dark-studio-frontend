# Dark Studio — frontend v0.8b

Editor local de roteiros e acompanhamento da geração de vídeos verticais. O projeto fica em `dark-studio-frontend/`, ao lado de `dark-studio-api/`. É possível editar e baixar o roteiro sem o servidor Java.

## Execução

Use Node.js 26.13.0 e npm 11.20.0, versões verificadas no desenvolvimento. Na pasta deste projeto, execute `npm ci` para instalar as dependências do lockfile e `npm run dev` para iniciar o Vite. Abra o endereço local exibido no terminal, normalmente http://127.0.0.1:5173/. No PowerShell, use `npm.cmd` caso a execução de scripts esteja restrita.

## Uso

Edite o exemplo ou importe um arquivo JSON de até 1 MB. O editor mostra a primeira inconsistência encontrada e a contagem de caracteres da narração. Quando o roteiro estiver válido, selecione **Revisar roteiro** e **Baixar JSON**. As ilustrações do exemplo são demonstrativas. Salve o arquivo antes de recarregar ou sair da página.

Para gerar vídeos, inicie a API Spring Boot na pasta irmã com Java 21, FFmpeg, FFprobe e as variáveis dos fornecedores configuradas no backend. O Vite encaminha `/api` para `http://127.0.0.1:8080` em desenvolvimento. Em uma hospedagem estática, o servidor também precisará encaminhar essa rota. Mantenha segredos exclusivamente no backend.

Em **Revisar roteiro**, escolha **Gerar vídeo** e confira o total de caracteres. **Confirmar geração** envia o roteiro e pode consumir créditos da ElevenLabs. O navegador envia um único POST por confirmação. Se o envio ficar sem resposta, confira a API antes de gerar novamente.

Mantenha a aba aberta. O acompanhamento consulta o estado até a conclusão ou falha. Se uma consulta falhar, **Retomar consulta** usa apenas GET. Encerrar o acompanhamento ou recarregar a página perde o vínculo local e não cancela o processamento no servidor. A v0.8b não mantém histórico.

## Verificações

- `npm test` executa os testes de validação, confirmação e acompanhamento com o executor nativo do Node e HTTP simulado.
- `npm run lint` executa o Oxlint.
- `npm run build` verifica os tipos e gera a aplicação em `dist/`.
- `npm run preview` serve a compilação localmente.

O código da interface fica em `src/App.tsx`, as ilustrações em `src/OceanArt.tsx`, o contrato e as regras em `src/script.ts` e os estilos em `src/index.css`. Mantenha o `package-lock.json` junto ao projeto.
