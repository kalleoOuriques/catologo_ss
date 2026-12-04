# Catálogo de peças · Sexta Santa

Prévia local, a partir da pasta `catalogo`.

```sh
python3 -m http.server 4174 --bind 127.0.0.1
```

Abra <http://127.0.0.1:4174/>.

O arquivo `produtos.json` segue a ordem do ranking de vendas da Sexta Santa. A quantidade vendida é usada somente na exportação. Cada botão de cor seleciona uma URL de imagem cadastrada em uma variante do Estoque. As imagens carregam do endereço original.

Para atualizar as fotos a partir do banco do Estoque, execute no diretório `estoque/backend`.

```sh
./.venv/bin/python manage.py shell -c 'import runpy; runpy.run_path("../../catalogo Sexta Santa/exportar.py")'
```

O exportador lê `Ranking_de_vendas_Sexta_Santa.xlsx` na raiz do projeto. A execução usa o banco configurado no Estoque para consultar as variantes e salva o JSON junto da página.
