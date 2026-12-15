# Dark Studio — frontend v0.8a

Editor local de roteiros de vídeos verticais. O projeto fica em `dark-studio-frontend/`, ao lado de `dark-studio-api/`. O servidor Java é dispensável nesta etapa.

## Execução

Use Node.js 26.13.0 e npm 11.20.0, versões verificadas no desenvolvimento. Na pasta deste projeto, execute `npm ci` para instalar as dependências do lockfile e `npm run dev` para iniciar o Vite. Abra o endereço local exibido no terminal, normalmente http://127.0.0.1:5173/. No PowerShell, use `npm.cmd` caso a execução de scripts esteja restrita.

## Uso

Edite o exemplo ou importe um arquivo JSON de até 1 MB. O editor mostra a primeira inconsistência encontrada e a contagem de caracteres da narração. Quando o roteiro estiver válido, selecione **Revisar roteiro** e **Baixar JSON**. As ilustrações do exemplo são demonstrativas. Salve o arquivo antes de recarregar ou sair da página.

A v0.8a funciona no navegador. A integração com a API e a confirmação antes da geração paga estão previstas para a v0.8b. Mantenha segredos de fornecedores exclusivamente no backend. Não inclua roteiros privados no projeto.

## Verificações

- `npm test` executa os testes de validação com o executor nativo do Node.
- `npm run lint` executa o Oxlint.
- `npm run build` verifica os tipos e gera a aplicação em `dist/`.
- `npm run preview` serve a compilação localmente.

O código da interface fica em `src/App.tsx`, as ilustrações em `src/OceanArt.tsx`, o contrato e as regras em `src/script.ts` e os estilos em `src/index.css`. Mantenha o `package-lock.json` junto ao projeto.
