# Martins Motors

Site da MM Martins Multimarcas, loja de carros usados em Guarulhos: estoque com filtros, página de cada carro com galeria e simulação de parcelas, avaliação do seu carro pelo WhatsApp, contato e um painel para a loja cadastrar e editar os carros.

Site: https://mm-ten-blond.vercel.app

## Stack

- Vite, React 19 e TypeScript
- three.js puro no carro 3D da página inicial (carregado depois da primeira pintura, sobre uma imagem estática; com movimento reduzido ele fica parado). Dá para girar arrastando ou pelo teclado. As outras páginas não baixam nada de 3D
- Funções da Vercel em `api/` e um Vercel Blob privado como banco chave/valor (`server/store.ts`)
- Vitest para os testes

## Rodando localmente

```bash
npm install
npm run dev        # http://localhost:5182, com a API funcionando
npm run verify     # typecheck, lint, testes e build
BROWSER="caminho/do/chromium" node tools/check-hero.mjs http://localhost:5182   # nenhum texto da abertura encosta no carro
```

Sem `BLOB_READ_WRITE_TOKEN`, a API grava em `.data/` (fora do git). Na primeira leitura, o estoque real de `src/mock/vehicleData.js` é importado para o banco.

## Painel

Abra `/admin`. Enquanto não existir administrador, a tela pede para criar a senha; depois disso só a senha cadastrada entra. Os dados do administrador ficam criptografados (AES-256-GCM) no Blob, a senha usa scrypt e a sessão é um cookie HttpOnly assinado, válido por 7 dias.

Um carro só sai de rascunho com marca, modelo e preço preenchidos. A API recusa o resto.

## Imagens e modelo 3D

Origem e licença de cada arquivo de `public/` estão em `ASSETS.md`. O carro 3D é um hatch sem marca, desenhado para este site por `tools/build-hatch.mjs`.
