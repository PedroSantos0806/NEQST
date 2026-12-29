# NEQST

## Identidade visual (obrigatória)

Antes de criar ou alterar qualquer coisa visual (tela do app, componente, e-mail, ícone, slide de apresentação, produto da marca), leia [`marca/README.md`](marca/README.md). Vale para `web/`, `crm/`, `supabase/templates/` e o que vier depois.

- Cores: só as de [`marca/tokens.css`](marca/tokens.css), mais branco e preto. Não invente cor nem tom intermediário.
- Limão (`#95D800`) nunca em texto ou ícone sobre fundo claro.
- Fonte: Outfit.
- Logo e ícones: só os arquivos de `marca/`.
- Se o guia não define (cor de erro, componente), pergunte em vez de inventar.

O totem (`web/src/screens/Totem.tsx`), a fila no celular (`Fila.tsx`), os parques (`Parks.tsx`, `Park.tsx`), a quadra (`Court.tsx`), a administração (`Admin.tsx`), o perfil (`Profile.tsx`), o login (`Login.tsx`) e os e-mails (`supabase/templates/`) já seguem o guia e servem de referência. Tela nova do app: use `Marca` e `Topo` (`web/src/components/Topo.tsx`) e as classes de `web/src/marca.css`. O CRM (`crm/`) ainda usa a identidade anterior: malva `#E6DDE2`, ocre `#C49051`, verde `#2F4629`, Bebas Neue, Archivo e logo cursivo. Não a copie para telas novas. Não migre telas existentes sem pedido.
