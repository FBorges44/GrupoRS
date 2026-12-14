# Portal do Cliente: como atualizar

O portal (`portal-cliente.html`) mostra a etapa do processo, o andamento da obra,
as atualizações semanais e a agenda com a equipe. Não há servidor: os dados ficam
em `data/obras.json`, publicado junto com o site.

## Privacidade
Cada obra é guardada sob uma chave = SHA-256 de `CÓDIGO|CPF` (CPF só com dígitos).
O arquivo é público, então **nunca** coloque nele nome completo, CPF, telefone ou
endereço exato do cliente. Use apenas o primeiro nome da funcionária responsável.

## Cadastrar uma obra nova
1. Abra `portal-acesso.html` (página interna, fora do menu e do Google).
2. Digite o código da obra (ex.: `RS-OB-0001`) e o CPF do titular.
3. Cole o bloco gerado dentro de `"obras"` em `data/obras.json` (atenção às vírgulas).
4. Envie ao cliente o código da obra e o link do portal.

## Atualização semanal (toda sexta, por exemplo)
Para cada obra, edite em `data/obras.json`:
- `atualizado_em`: data de hoje (`AAAA-MM-DD`). Com mais de 8 dias o portal avisa que está atrasado.
- `etapa_atual`: 1 Pré-cadastro · 2 Documentação e jurídico · 3 Alvará · 4 Cartório · 5 Construção · 6 Entrega.
- `progresso_obra`: 0 a 100.
- `prazos`: texto opcional por etapa, ex. `"3": "Alvará liberado em 20/10/2026"`.
- `proxima_visita`: compromisso confirmado, ex. `"2026-12-18T09:00"`, ou `""`.
- `atualizacoes`: acrescente `{ "data": "...", "titulo": "...", "texto": "..." }`.
- `aviso` (opcional): recado só para essa obra. `aviso_geral` vale para todos.

## Agenda
O botão "Pedir agendamento" abre o WhatsApp oficial com a obra, o motivo e a data
preferida. A funcionária responsável confirma e registra em `proxima_visita`.

## Antes do lançamento
Apague a obra de teste `RS-OB-TESTE` (CPF de teste 529.982.247-25) quando cadastrar clientes reais.
