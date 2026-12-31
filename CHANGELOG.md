# Changelog

## 1.0.3

- Configurações: nome, endereço e título da página do catálogo editáveis.
- O `/catalogo` passa a mostrar só "Catálogo" (ou o título escolhido).
- Subcategorias podem ser renomeadas.
- Requer a API 1.0.3.

## 1.0.2

- Subcategorias/marcas (ex.: LMFit, Muza): tela no painel com logo, ordem e quais aparecem no topo.
- Bolinhas no topo do `/loja` e do `/catalogo` que filtram os produtos; o link `?marca=` é compartilhável. Só aparecem com duas ou mais.
- Campo "Subcategoria (marca)" no cadastro de produto e atribuição em lote.
- Requer a API 1.0.2.

## 1.0.1

- Preço de atacado vazio ou zerado passa a usar o preço normal (catálogo, carrinho e pedido não saem mais com R$ 0,00).
- A vitrine do `/catalogo` mostra o preço de atacado junto do selo "Atacado".
- Versionamento por PR.

## 1.0.0

- Base em produção antes do versionamento (tag `v1.0.0`).
