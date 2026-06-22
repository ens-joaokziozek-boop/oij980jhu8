# Comanda — Plataforma de Operação de Restaurantes

SaaS multi-restaurante com quatro módulos conectados: **Cliente** (cardápio via QR Code), **Cozinha** (kanban de pedidos em tempo real), **Garçom** (app mobile de entregas e atendimento) e **Financeiro** (dashboard de faturamento e pagamentos).

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 16 (App Router, React 19) |
| Estilos | Tailwind CSS v4 |
| Animações | Framer Motion |
| Gráficos | Recharts |
| Estado do cliente | Zustand (persistido no localStorage) |
| Banco de dados (dev) | SQLite via `node:sqlite` (built-in Node 22) |
| Validação de API | Zod |
| Fontes | Fraunces Variable · Plus Jakarta Sans · JetBrains Mono |

---

## Pré-requisitos

- **Node.js ≥ 22.5.0** (necessário para `node:sqlite` nativo)
- npm ≥ 10

---

## Início rápido

```bash
# 1. Instalar dependências
npm install

# 2. Popular o banco de dados com dois restaurantes de demonstração
npm run db:seed

# 3. Iniciar o servidor de desenvolvimento
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) — você verá a página inicial com acesso a todos os módulos, para cada restaurante de demonstração.

---

## Os quatro módulos

### 🍽️ Cliente — `/m/[slug]/[tableToken]`
Cardápio digital acessado via QR Code da mesa. Sem login — identificação por dispositivo anônimo. Permite montar pedido, chamar garçom, pedir a conta e avaliar a experiência.

### 👨‍🍳 Cozinha — `/cozinha/[slug]`
Painel kanban em tempo real (atualiza a cada 5s) com três colunas: **Recebidos → Em Preparo → Prontos**. Cada pedido mostra itens, observações, mesa e tempo decorrido (com alerta visual após 10 e 20 minutos). Toca um som quando um pedido novo chega. Protegido por PIN.

### 🧑‍🔧 Garçom — `/garcom/[slug]`
App mobile com três abas: **Entregas** (pedidos prontos para levar à mesa), **Chamados** (mesas pedindo atendimento) e **Contas** (solicitações de fechamento de conta, com forma de pagamento e valor). Atualiza automaticamente e toca um som a cada novidade. Protegido pelo mesmo PIN da cozinha.

### 💰 Financeiro — `/financeiro/[slug]`
Dashboard com faturamento, número de pedidos, ticket médio e taxa de serviço acumulada. Gráfico de receita por horário, breakdown por forma de pagamento (dinheiro/cartão/Pix) e lista detalhada de pedidos do período (hoje / 7 dias / 30 dias). Protegido por PIN próprio.

**PIN de demonstração para todos os painéis de equipe: `1234`**
(Cozinha e Garçom compartilham o mesmo PIN operacional; o Financeiro tem PIN separado.)

---

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (Turbopack) |
| `npm run build` | Build de produção |
| `npm run start` | Inicia o servidor de produção |
| `npm run db:seed` | Popula o banco com dados de demonstração |
| `npm run db:reset` | Apaga o banco e re-executa o seed (útil para testes) |

---

## Estrutura do projeto

```
comanda/
├── src/
│   ├── app/
│   │   ├── layout.tsx                    # Layout raiz (fontes, ThemeEffect)
│   │   ├── page.tsx                      # Hub: acesso a todos os módulos
│   │   ├── globals.css                   # Design tokens (Tailwind @theme)
│   │   ├── api/
│   │   │   ├── auth/route.ts             # Login/logout por PIN (cozinha/garçom/financeiro)
│   │   │   ├── orders/route.ts           # Pedidos do cliente
│   │   │   ├── kitchen/orders/route.ts   # Listagem e avanço de status (cozinha)
│   │   │   ├── waiter/{dashboard,orders,calls,bills}/route.ts
│   │   │   ├── financial/route.ts        # Resumo e pedidos do período
│   │   │   ├── waiter-calls/route.ts     # Chamada de garçom (cliente)
│   │   │   ├── bill-requests/route.ts    # Solicitação de conta (cliente)
│   │   │   ├── feedback/route.ts
│   │   │   └── recommendations/route.ts
│   │   ├── m/[slug]/[tableToken]/        # Módulo Cliente
│   │   ├── cozinha/[slug]/               # Módulo Cozinha
│   │   ├── garcom/[slug]/                # Módulo Garçom
│   │   └── financeiro/[slug]/            # Módulo Financeiro
│   ├── components/
│   │   ├── brand/                        # LogoMark, Wordmark, RestaurantMark (monograma)
│   │   ├── CustomerApp.tsx               # Orquestrador do módulo Cliente
│   │   ├── kitchen/                      # PinLogin, KitchenOrderCard
│   │   ├── waiter/                       # WaiterApp (tabs de entrega/chamado/conta)
│   │   ├── financial/                    # FinancialApp, MetricCard, DateRangePicker
│   │   ├── ui/                           # Componentes base reutilizáveis
│   │   ├── menu/, cart/, order/, layout/
│   ├── lib/
│   │   ├── db/
│   │   │   ├── client.ts                 # Singleton DatabaseSync + schema embutido
│   │   │   ├── mappers.ts
│   │   │   └── repositories/             # Todo o acesso a dados passa por aqui
│   │   ├── i18n/                         # Tradução (pt-BR padrão + en + es)
│   │   ├── api-client.ts, api-handler.ts, validation.ts
│   ├── store/                            # Zustand: carrinho, UI, toasts
│   └── types/index.ts
├── scripts/seed.mjs                      # Dados de demonstração
└── data/                                 # Banco SQLite (criado automaticamente)
```

---

## Identidade visual

A marca **Comanda** tem um ícone próprio (`LogoMark`) — um ticket estilizado com furos de destacável, sem uso de emojis. Cada restaurante recebe um selo de identidade tipográfico (`RestaurantMark`, monograma com a inicial do nome) sobre sua cor de marca — mais sóbrio e consistente que ilustrações genéricas.

Paleta neutra "stone" quente, tipografia editorial (Fraunces para títulos, Plus Jakarta Sans para corpo, JetBrains Mono para preços/números), cor de marca usada com parcimônia — reservada a ações, seleções e poucos pontos de destaque, nunca pintando a interface inteira.

---

## Variáveis de ambiente

Copie `.env.example` para `.env` e ajuste:

```env
DATABASE_FILE=./data/comanda.db
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Segurança de acesso

Cozinha, Garçom e Financeiro são protegidos por PIN numérico, com sessão em cookie httpOnly (8 horas de validade). PINs ficam armazenados por restaurante nas colunas `kitchen_pin` e `financial_pin` da tabela `restaurants`. Em produção, recomenda-se hash dos PINs e/ou autenticação de funcionário mais robusta (ver próximos passos abaixo).

---

## Indo para produção

1. **Banco**: migrar para PostgreSQL (schema atual serve como referência direta).
2. **PINs**: aplicar hash (bcrypt/argon2) em vez de texto plano.
3. **Autenticação de funcionário**: para operações maiores, considerar contas individuais por garçom/cozinheiro em vez de PIN compartilhado.
4. **Imagens de pratos**: implementar upload no módulo Admin (próxima fase) e armazenar em S3/Cloudflare R2.
5. **Notificações sonoras**: o sinal sonoro da Cozinha e do Garçom depende de interação prévia do navegador com a página (política de autoplay); validar em tablets/celulares reais de produção.

---

## Próximas fases do produto

| Módulo | Descrição |
|---|---|
| **Admin** | Gerenciamento de cardápio, mesas, PINs e configurações do restaurante |
| **Ouvidoria** | Painel de feedback e relacionamento com o cliente |

---

## Licença

Proprietário — todos os direitos reservados.
