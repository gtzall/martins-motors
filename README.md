# Martins Motors

Site da MM Martins Multimarcas, loja de carros usados em Guarulhos: estoque com filtros, página de cada carro com galeria e simulação de parcelas, avaliação do seu carro pelo WhatsApp, contato e um painel para a loja cadastrar e editar os carros.

Site: https://mm-ten-blond.vercel.app

## Stack

- Vite, React 19 e TypeScript
- three.js puro no carro 3D da página inicial, desenhado em um worker (OffscreenCanvas) para a página nunca travar enquanto ele carrega. Uma imagem estática aparece antes; sem suporte, com economia de dados ou em aparelho fraco, ela fica. Dá para girar arrastando ou pelo teclado. As outras páginas não baixam nada de 3D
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

Abra `/admin`. Enquanto não existir administrador, a tela pede para criar a senha; depois disso só a senha cadastrada entra. No site publicado, esse primeiro acesso pede também o código definido na variável `ADMIN_SETUP_CODE` (12 caracteres ou mais). Sem ela o primeiro acesso fica fechado, para que ninguém crie o administrador antes da loja. Os dados do administrador ficam criptografados (AES-256-GCM) no Blob, a senha usa scrypt e a sessão é um cookie HttpOnly assinado, válido por 7 dias.

Tentativas de entrar são contadas no banco, para todas as instâncias juntas: 5 a cada 15 minutos por endereço e 50 no total da conta. Senha esquecida: apague `admin/account.json` no Blob e faça o primeiro acesso de novo. Carros excluídos ficam 30 dias na lixeira do painel.

Cada carro diz se aceita troca (sim, não, ou só um tipo de carro) e se pode ser financiado. Em "Não informar", o site não promete nada: manda perguntar à loja. Marque sempre o mesmo que está na descrição.

Um carro novo começa vazio e só sai de rascunho com marca, modelo, preço, ano, combustível e câmbio escolhidos. A API recusa o resto.

A busca (`src/lib/search.ts`) lê preço e ano escritos em palavras, perdoa erro de digitação e palavra escrita como se fala ("corrola", "foks"), ordena por "barato", "novo" e "menor km", e só responde a "família", "grande" ou "primeiro carro" com o que está escrito no anúncio. Sem resultado, mostra os carros mais próximos e o WhatsApp. Carro vendido nunca entra em contagem.

## Visual

Estúdio claro: chão cinza, tinta preta, folhas brancas, uma família de letra. O verde só marca o melhor valor. As cores, raios e sombras ficam no começo de `src/styles/base.css`; a cor da marca MM é o token `--mark`.

O espaço entre letras fica em `--tight` e `--tight-figures` (`src/styles/base.css`). No peso 800 da Host Grotesk, valores menores fazem pares como "rc", "es" e a vírgula encostarem.

### Carro recortado

Cada carro pode ter um recorte: a foto sem o fundo, em pé no chão do site. Três dos primeiros foram contornados à mão em `tools/build-cutouts.mjs`, que roda fora do site e não entra no `package.json`. Todos usam a mesma escala, a partir do comprimento real de cada carro (medidas e fontes no próprio arquivo). As fotos do Uno e da Spin cortam a frente do carro, então esses dois não têm recorte: a foto original aparece inteira. Para um carro novo, envie no painel um PNG ou WebP com fundo transparente: o painel acerta o tamanho, a linha do chão e a sombra. O cartaz de cada carro (a imagem que aparece ao compartilhar o link) é desenhado pelo próprio painel, com o nome do modelo na cor do carro, e refeito sozinho quando nome, ano, cor ou foto mudam. Os dos cinco primeiros saem de `tools/build-posters.mjs`, que lê o estoque do repositório e anota a chave de cada um; um teste avisa se algum ficar para trás. Sem recorte, a foto inteira entra no cartaz como na página do carro, e se for editada o cartaz diz.

Sem recorte, a primeira foto aparece inteira, em pé no mesmo chão, seja qual for o formato dela. Nenhum botão fica em cima do carro: os controles têm uma faixa própria acima dele. As fotos originais continuam na galeria.

Depois de mexer no carro 3D ou na luz: `BROWSER=... node tools/shoot-poster.mjs http://localhost:5182` refaz a imagem de abertura e a de compartilhamento.

## Sem conexão

Uma página que não baixa nunca apaga a que está aberta: aparece um aviso com "Tentar de novo". Os carros já carregados continuam abrindo, com a hora dos preços no topo, e as fotos que faltaram voltam sozinhas quando a conexão volta.

A tela que o servidor desenha (`api/estoque.ts`, `api/car.ts`, início) usa as mesmas marcas dos componentes e fica por baixo do app até ele pintar as próprias fotos (`handOver` em `src/main.tsx`). Quem mudar um lado muda o outro.

## Imagens e modelo 3D

Origem e licença de cada arquivo de `public/` estão em `ASSETS.md`. O carro 3D é um hatch sem marca, desenhado para este site por `tools/build-hatch.mjs`.
