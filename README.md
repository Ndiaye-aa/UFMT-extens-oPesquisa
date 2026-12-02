# UFMT · Projetos de Extensão e Pesquisa (front-end)

SPA estática (Vite + JavaScript puro + Web Components): sistema independente da UFMT, com o visual do Design System "UFMT Projetos" (não depende do Portal de Sistemas).
Roda a jornada dos três perfis com **dados simulados** e troca para a API REST mudando só `VITE_API_MODE`.

Documentos de referência em [`docs/`](docs/): protótipo (12 passos), plano de implementação e previews do Design System "UFMT Projetos".

## Rodar

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unitários (Vitest) — npm test -- --coverage para cobertura
npm run e2e          # ponta a ponta + axe (Playwright; instale antes: npx playwright install)
npm run lint         # ESLint + Prettier
npm run lighthouse   # build + Lighthouse CI (performance ≥ 90, acessibilidade ≥ 95, JS ≤ 150 KB)
npm run build        # gera dist/
```

## Usuários de demonstração (senha `demo1234`)

| Perfil      | CPF            | Nome                       |
| ----------- | -------------- | -------------------------- |
| Discente    | 052.341.798-50 | Thiago Moreira Teles       |
| Docente     | 318.204.567-90 | Prof. Dr. Ricardo Lima     |
| Coordenação | 427.109.385-88 | Profa. Dra. Carla Mendonça |

Código de recuperação de senha no modo demonstração: `123456`.
O "hoje" da demonstração é 02/03/2027 (jornada do protótipo); mude com `VITE_DEMO_TODAY`.
O botão **Restaurar dados de demonstração** no rodapé recarrega os seeds e encerra a sessão.

## Variáveis (`.env`)

| Variável           | Valores           | Efeito                         |
| ------------------ | ----------------- | ------------------------------ |
| `VITE_API_MODE`    | `mock` \| `http`  | De onde vêm os dados           |
| `VITE_API_URL`     | URL               | Base da API quando `http`      |
| `VITE_MOCK_ERRORS` | `true` \| `false` | 2% das chamadas do mock falham |

## Arquitetura

```
pages/ → services/ → api/client.js → mock-adapter (localStorage) | http-adapter (fetch)
```

- Páginas exportam `render(ctx)` (HTML) e `mount(root, ctx)` (eventos). Todo dado entra pelo template `html` de `utils/dom.js`, que escapa HTML.
- `src/router/routes.js` é a tabela única: roteador, guards e menus leem dela.
- ESLint impede página ou componente de importar `api/` (RNF09).
- **Contrato da API:** [`docs/openapi.yaml`](docs/openapi.yaml). Um teste (`tests/unit/contract.test.js`) valida toda resposta do mock contra esse schema e falha se o mock tiver um endpoint não documentado. Endpoints com `x-status: planejado` são a proposta para o back-end revisar.
- Regras puras (requisitos, vagas, prazos) ficam em `services/*.rules.js` e `services/requirements.js`, usadas tanto pela tela quanto pelo mock.
- Estilos: `tokens.css` e `components.css` vêm do Design System sem alteração (só os `@import` de CDN foram removidos; fontes e ícones são servidos localmente). `app.css` usa apenas `var(--token)`.

## ⚠️ Segurança

Este front **não** substitui a segurança do servidor. O hash SHA-256 do mock é só demonstração (sem sal), e guards e campos somente leitura são conveniência de interface.
RNF01, RNF02 e RNF10 só valem quando o back-end também aplicar as regras.

## Estado

| Sprint | Escopo                                                                                                                                                                                       | Situação |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 0–1    | Fundação, CI, roteador, guards, sessão, mock, login/cadastro/senha (RF01–RF03), portal                                                                                                       | ✅       |
| 2      | Componentes (tabela, alerta, diálogo, toast), catálogo com busca, filtros e paginação, detalhe (RF06–RF09)                                                                                   | ✅       |
| 3      | Inscrição com requisitos recalculados no "servidor", minhas inscrições em tempo real, perfil, contrato OpenAPI (RF04, RF05, RF10–RF12)                                                       | ✅       |
| 4      | Docente: meus projetos, nova proposta com rascunho, seleção com limite de vagas e indeferimento com motivo, reuniões e homologação de frequência (RF16–RF20)                                 | ✅       |
| 5      | Relatórios, desligamento, bolsas com bloqueio de acúmulo, conclusão com certificados, painel do projeto, avisos e sino, certificado em PDF e validação pública (RF13–RF15, RF21–RF23, RNF07) | ✅       |
| 6      | Coordenação: painel, aprovar propostas, alunos em projetos (RF24), horas de extensão com CSV (RF25), bolsas e acúmulos, relatórios exigidos; jornada E2E dos 12 passos; Lighthouse CI        | ✅       |

Todas as rotas do plano estão implementadas. O contrato `docs/openapi.yaml` (41 operações) está todo coberto pelo mock e validado em teste.

## Roteiro da apresentação (12 passos)

Antes de começar, clique em **Restaurar dados de demonstração** no rodapé.

1–2. Docente (318.204.567-90) → **Nova proposta** → enviar. 3. Coordenação (427.109.385-88) → painel mostra "Nova proposta recebida" → **Aprovar**.
4–7. Discente (052.341.798-50) → **Início** do sistema → atalho **Catálogo de projetos** → buscar → detalhe → **Confirmar inscrição** → status em tempo real.
8–9. Docente → **Seleção** (aprovar) → **Reuniões e frequência** (agendar e homologar). 10. Discente → **Meus projetos** → painel com alertas; **Avisos e prazos**. 11. Docente → **Relatórios** → enviar o final → **Concluir e emitir certificados**; discente baixa o PDF; o código valida em `#/validar`. 12. Coordenação → painel mostra "Certificado emitido" e as horas atualizadas.

O teste `tests/e2e/jornada.spec.js` percorre exatamente esse roteiro.
