# Templates de e-mail do NEQST

Os arquivos ao lado são colados em **Supabase Dashboard → Authentication →
Emails → Templates**, um por aba. Cada um tem o seu assunto sugerido no
comentário da primeira linha.

As variáveis entre `{{ }}` são do Supabase e precisam ficar como estão:

| Variável | O que vira |
|---|---|
| `{{ .ConfirmationURL }}` | o link que confirma a ação |
| `{{ .SiteURL }}` | o endereço do app, de onde vem o logo |
| `{{ .Email }}` | o e-mail do destinatário |
| `{{ .Token }}` | o código de 6 dígitos (alternativa ao link) |
| `{{ .Data.full_name }}` | o nome digitado no cadastro |

**Antes de testar**: o link só volta para o app se o Site URL e as
Redirect URLs estiverem certos (ver `docs/web.md`). Com o Site URL
padrão, todo link aponta para `localhost:3000`.

O e-mail é renderizado por clientes antigos (Outlook, Gmail nativo),
então aqui vale HTML de 2005: tabelas, estilo inline, nada de flexbox.

As cores são as de [`marca/`](../../marca/README.md). A fonte pede Outfit
e cai em Helvetica ou Arial, porque quase nenhum cliente de e-mail baixa
fonte. O logo é PNG (e-mail não abre SVG) e vem do próprio app, em
`web/public/icons/email-logo.png`, pelo `{{ .SiteURL }}`: publique o app
antes de colar os templates, senão o logo não aparece.
