# RS Oficina — sistema de gestão (gratuito)

App web (funciona como aplicativo no iPhone e abre no computador) que usa o **Google Planilhas** como banco de dados,
o **Google Drive** para guardar fotos e PDFs gerados (pasta privada), e o **GitHub Pages** para hospedar. Custo: R$ 0.

```
rs-oficina/
├── index.html, manifest.webmanifest, sw.js
├── css/style.css
├── js/               (config, api, telas, pdf, app)
├── assets/
│   ├── logo_rs.png, icon-*.png
│   ├── pdf/          (cabeçalho, rodapé e ícones usados nos PDFs e nas telas)
│   └── icones/       <<< COLOQUE AQUI os seus PNGs de ícones do app
└── apps-script/      (código que vai na planilha — NÃO sobe pro GitHub)
```

## PARTE 1 — Planilha + Apps Script (back-end)

1. Em sheets.google.com crie uma planilha em branco chamada **RS Oficina**.
2. **Extensões > Apps Script**. Apague o que houver e cole todo o `apps-script/Code.gs`. Salve.
3. Escolha a função **setup** e clique **Executar** (autorize: Revisar permissões > sua conta > Avançado > Permitir).
   Cria as abas e a pasta privada **RS Oficina - Fotos** no seu Drive.
   **Se você já tinha rodado uma versão anterior, rode o `setup` de novo**: ele só acrescenta as colunas novas
   (versão e transmissão do veículo, diagnóstico da OS) e não apaga nada.
4. **Configurações do projeto > Propriedades do script > Adicionar propriedade**: nome `SENHA`, valor = a senha de acesso.
   (Depois você troca a senha dentro do app, em Configurações.)
5. **Implantar > Nova implantação > App da Web** — Executar como: **Eu**; Quem pode acessar: **Qualquer pessoa**.
   Copie a URL que termina em `/exec`.
   Se estiver **atualizando** uma implantação antiga: Implantar > Gerenciar implantações > lápis > Versão **Nova versão** (a URL não muda).

## PARTE 2 — Colocar a URL no app (uma única vez)

Abra `js/config.js` e cole a URL em `API_URL: "…"`. Pronto: o app nunca mais pede a URL.

## PARTE 3 — Publicar no GitHub Pages

1. Crie conta no github.com e um repositório (ex.: `rs-oficina`).
2. Envie **tudo, menos a pasta `apps-script`** (Add file > Upload files).
3. **Settings > Pages > Branch: main / (root) > Save**. Em ~1 minuto o site fica em `https://SEU-USUARIO.github.io/rs-oficina/`.

## PARTE 4 — Primeiro acesso

1. Abra o endereço, digite a senha.
2. **iPhone:** Safari > Compartilhar > **Adicionar à Tela de Início**.

## Ícones do app
Copie seus PNGs para `assets/icones/` com os nomes: `icone_menu`, `icone_notificacoes`, `icone_perfil`, `icone_voltar`,
`icone_avancar`, `icone_buscar`, `icone_atualizar`, `detalhe_faixa_amarela`, `detalhe_silhueta_carro`, `icone_status_ok`,
`icone_alerta`, `icone_informacao`, `icone_calendario_resumido`, `icone_grafico`, `icone_configuracao`,
`selo_qualidade_confianca_desempenho`, `faixa_slogan`, `assinatura_logo_rs` (todos `.png`).
Sem o arquivo, o app mostra um símbolo de texto no lugar — nada quebra.

## Como usar
- **Clientes:** cadastro com veículo (marca, modelo, versão/motor, cor, ano, placa, KM, transmissão, observação).
- **Ordens de Serviço:** seções iguais às do PDF (identificação, diagnóstico, serviços, próxima revisão (opcional), peças, financeiro).
  Campos opcionais deixados em branco não aparecem no PDF. Peça com **fornecedor** aparece no título do grupo.
- **PDFs** (nota, orçamento, relatório): depois de gerado, o PDF fica guardado de forma privada e o botão passa a
  **Ver PDF** (só gera de novo se você mudar algo). Na tela "PDF pronto": **Enviar no WhatsApp**, **Ver PDF** e **Baixar**.
- **WhatsApp:** no iPhone abre a lista de compartilhamento com o PDF e o texto prontos; escolha o WhatsApp e o contato do
  cliente (o WhatsApp não permite escolher o contato automaticamente ao enviar arquivo). No computador, o PDF é baixado e a
  conversa abre com o texto pronto para você anexar. Sem Google Drive e sem links.
- **Relatórios:** abrem para visualização; use **Editar** para alterar.
- **Agendamentos:** **Calendário** mensal (pontos coloridos por dia, anel na data de entrega, toque no dia para ver e agendar)
  e **Lista** com filtros e barra de prazo. O sino avisa o que vence em breve ou está atrasado.
- **Orçamentos / Relatórios com fotos / Serviços (catálogo):** como antes.
- **Configurações:** **alterar senha**, **editar dados da oficina** (endereço, telefone e as 3 palavras do rodapé; ficam salvos neste aparelho e valem para os PDFs; o rodapé aceita 1 a 3 frases, mesmo longas), sair.

## Ajustes rápidos
Rodapé dos PDFs, prazo do alerta amarelo e qualidade das fotos: `js/config.js`.


> **Atualizando de uma versão anterior:** cole o novo `Code.gs`, rode `setup` de novo e implante **nova versão**. A pasta "RS Oficina - PDFs enviados" não é mais usada e pode ser apagada.


## Miniatura ao compartilhar o link
No `index.html`, troque `https://SEU-USUARIO.github.io/SEU-REPOSITORIO/assets/miniatura.png` (linha `og:image`) pelo endereço real do seu GitHub Pages. O WhatsApp guarda a miniatura em cache; se não aparecer de primeira, tente com `?v=2` no fim do link.

## Rodapé do PDF
As 3 palavras (Qualidade • Confiança • Desempenho) são texto, não imagem: mude em Configurações. A imagem do rodapé (`assets/pdf/footer.jpg`) só tem a silhueta do carro e as faixas.
