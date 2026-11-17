# Roadmap

## Navegação e filtros por tipo de produto (concluído)
- [x] Regras de tipo para todos os departamentos ("Outros" < 5%)
- [x] Gravar departamento/tipo em todos os produtos (importadores + correção automática + carga inicial)
- [x] Filtros: Categoria (tipos, múltipla escolha, 8 + Ver todos), Marca, Loja, Faixa de preço, Desconto mínimo, Frete grátis com contagens corretas
- [x] Páginas /categoria/<departamento>/<tipo> (≥10 produtos), intro com dados reais, breadcrumb, sitemap, noindex em combinações
- [x] /ofertas e /busca: tipos agrupados por departamento; chips de /ofertas levam aos tipos
- [x] Menu de categorias com departamentos, principais tipos e contagens; cards da home levam aos tipos
- [x] Celular: botão "Filtrar (N)", "Limpar" e "Ver X produtos"
- [x] Relatório: tabela por departamento, 10 exemplos, contagens de moda e casa
- [x] Novos departamentos (≥100 produtos ou ≥2 tipos com ≥10): Automotivo, Ferramentas e Construção, Livros e Papelaria, Alimentos e Bebidas e outros que os dados justificarem — sem forçar produto em departamento errado; card na home, chip em /ofertas, página, menu e filtros; incluir na tabela final
- [x] Imagens aprovadas dos 6 novos departamentos nos cards da home

## Auditoria de classificação (concluído)
- [x] Peças de TV → Eletrônicos › "Peças e reparos"; jogos de tabuleiro/memória/cartas → Brinquedos; jogo americano/porta-guardanapo/mesa → Casa; joystick fora de Automotivo; mini moto de brinquedo → Brinquedos
- [x] Revisar 30 produtos aleatórios por tipo com página própria, corrigir regras, tabela por departamento
- [x] Ocultar medicamentos do site todo (exibição, indexação, sitemap, busca, filtros); manter aparelhos; avisar se Saúde < 100
- [x] Juntar Saúde com Beleza (aparelhos e suplementos em Beleza; página Saúde deixa de existir)
- [x] Rótulo do selo e filtro de desconto: "Desconto informado pela loja"

## Filtros por atributo (em andamento)
- [ ] Extração por regras (título, ficha técnica, variantes) gravada no índice como attr_* na importação e na correção automática
- [ ] Tamanho de Moda/Esportes somando as variantes do mesmo produto
- [ ] Filtros nas páginas de tipo e quando exatamente um tipo estiver marcado (departamento, /ofertas, /busca); múltipla escolha com contagem, ordenação natural
- [ ] Mostrar só atributos com ≥ 50% de cobertura no tipo; nunca "Sem informação"; celular no painel "Filtrar (N)"
- [ ] SEO: combinações com noindex e canonical para a página do tipo
- [ ] Carga inicial no catálogo inteiro
- [ ] Relatório: tabela por departamento com cobertura, descartados, 15 atributos × 5 exemplos, teste desktop e 360/375/390
