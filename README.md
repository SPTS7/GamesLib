# Dois dados de Conversa - Ludoteca 🎲💬

Este é o repositório da biblioteca (ludoteca) de jogos de tabuleiro do grupo **Dois dados de Conversa**. 

O site é gerado de forma estática e publicado automaticamente no **GitHub Pages** através de uma Action que extrai a lista de jogos de um ficheiro CSV (`games.csv`), enriquece os detalhes (como descrição, imagens e peso de complexidade) a partir da API do **BoardGameGeek (BGG)**, e monta a interface.

---

## 🎨 Design & Cores

O site foi desenhado de forma moderna e responsiva com as cores oficiais do grupo:
*   **Fundo:** `#F2E2B0` (Creme Quente)
*   **Destaque Principal:** `#E66650` (Vermelho Coral)
*   **Destaque Secundário:** `#489A8E` (Verde Azulado/Teal)
*   **Texto & Bordas:** `#1F333E` (Azul Escuro/Navy)

---

## 🚀 Como Adicionar Jogos

Para adicionar ou remover jogos da ludoteca, basta editar o ficheiro `games.csv` na raiz do projeto:

1. Abra o ficheiro `games.csv` (pode usar um editor de texto ou Excel).
2. Adicione uma linha com o seguinte formato:
   ```csv
   name,owner,players,difficulty,bgg_id
   Catan,Simão,3-4,Medium-Light,13
   ```
   *   **`name` (obrigatório):** O nome do jogo como quer que apareça no site.
   *   **`owner` (obrigatório):** O nome da pessoa que possui o jogo (para filtros de dono).
   *   **`players` (opcional):** Contagem de jogadores personalizada (ex: `2-4`, `1-5`). Se deixar em branco, o site usará o número oficial do BGG.
   *   **`difficulty` (opcional):** Dificuldade personalizada (ex: `Fácil`, `Médio`). Se deixar em branco, o site exibirá apenas a complexidade numérica oficial do BGG.
   *   **`bgg_id` (opcional, mas altamente recomendado):** O ID oficial do jogo no BoardGameGeek (pode ser encontrado no URL do jogo no site do BGG, ex: `boardgamegeek.com/boardgame/13/catan` -> ID é `13`). Se deixar vazio, o script tentará pesquisar pelo nome, mas o resultado pode ser ambíguo.

3. Faça commit e push para o ramo `main` do GitHub. A página será atualizada automaticamente!

---

## 💻 Desenvolvimento Local

Se quiser correr o projeto localmente para testar alterações na interface ou atualizar os dados manualmente:

### Pré-requisitos
*   **Python 3.x** instalado.

### 1. Configurar Variáveis de Ambiente
Devido às políticas de segurança introduzidas pela API do BoardGameGeek em 2025, todos os pedidos requerem um token de aplicação (API key/Bearer token).
1. Registe a sua aplicação no site do BGG para obter um token: [BGG Applications](https://boardgamegeek.com/applications).
2. Crie um ficheiro `.env` na raiz do projeto (ou copie o ficheiro de exemplo `.env.example`).
3. Adicione o seu token de acesso:
   ```env
   BGG_API_KEY=o_seu_token_aqui
   ```

### 2. Correr o Script de Compilação
Execute o script Python para ler o CSV, consultar a API do BGG, atualizar o cache e gerar o ficheiro `games.json`:
```bash
python3 scripts/fetch_games.py
```
> [!TIP]
> O script cria automaticamente uma pasta `data/bgg_cache.json`. Este ficheiro guarda os dados já descarregados do BGG para evitar chamadas de API repetidas e acelerar compilações futuras. Pode incluir este ficheiro nos seus commits.

### 3. Iniciar Servidor Local
Para visualizar a interface no navegador, inicie um servidor HTTP local simples (para evitar problemas de CORS ao carregar o JSON localmente):
```bash
# Com Python 3
python3 -m http.server 8000
```
Depois, aceda a `http://localhost:8000` no seu browser.

---

## 🛠️ Configuração da Publicação (GitHub Pages)

Para que a publicação automática funcione corretamente no GitHub:

1. **Adicionar o Token às Configurações do Repositório (Secrets):**
   * No seu repositório no GitHub, aceda a **Settings** > **Secrets and variables** > **Actions**.
   * Crie um novo Repository Secret chamado `BGG_API_KEY` e cole o seu token de acesso do BGG.

2. **Ativar o GitHub Pages:**
   * Vá a **Settings** > **Pages**.
   * Em **Build and deployment** > **Source**, selecione **GitHub Actions** (em vez de *Deploy from a branch*).

Agora, sempre que fizer push para o ramo `main`, o GitHub Actions irá:
1. Ler o seu `games.csv`.
2. Correr o script python injetando o `BGG_API_KEY`.
3. Compilar a base de dados final `games.json`.
4. Publicar diretamente no site do GitHub Pages!
