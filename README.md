# Martins Motors

Site de uma loja de veículos: catálogo com filtros, página de cada carro, simulação de financiamento, avaliação de usado, contato e um painel administrativo para cadastrar veículos.

Site: https://mm-ten-blond.vercel.app

## Stack

- React 19 com Create React App e CRACO
- React Router
- Tailwind CSS e componentes Radix
- React Hook Form com Zod
- Axios para a API de veículos do painel

## Rodando localmente

```bash
npm install
cp .env.example .env   # REACT_APP_BACKEND_URL aponta para a API do painel
npm start
```

O catálogo usa os dados de `src/mock/vehicleData.js`. O painel administrativo usa a API definida em `REACT_APP_BACKEND_URL`.
