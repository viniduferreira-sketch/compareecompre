# Roadmap

## Correção Centauro
- [x] Ignorar contadores em valid_to, preservar datas reais e sinais de indisponibilidade; alias centauro-br
- [ ] Recuperar disponibilidade somente com evidência atual do feed, preservando demais campos e controles
- [ ] Executar testes e conferir produtos na loja da prévia; não publicar

## Apresentação da página de produto — sete ajustes
- [x] Resumo automático e prós/contras/perguntas derivados de evidências, preservando dados nativos e identificando texto automático
- [x] Extração de ficha técnica na apresentação para todas as fontes, sem alterar importadores; campos estruturados têm prioridade
- [x] Frase de valor honesta, tradução de breadcrumb (723 categorias de feeds + categorias ML persistidas auditadas) e leitura do histórico real
- [x] Artigos relacionados por categoria com fallback genérico; dados opcionais estáveis no carregamento inicial
- [x] Testes de apresentação e regressão; seis produtos reais de ML/Awin/Lomadee, perguntas abertas, histórico Mizuno e celular 375px; SEO e sincronizações preservados; não publicar

## Facebook: imagem por URL
- [x] Campo opcional ao lado do upload em criação e edição; arquivo tem prioridade sobre URL
- [x] Usar image_url existente para persistência; payload compartilhado aceita URLs externas no envio imediato e automático agendado; 25 testes aprovados
- [x] Post de teste com URL pública criado na prévia: campo presente nos dois formulários, URL salva no banco e reapresentada na edição, prévia da imagem correta; post cancelado em seguida, nada publicado

## Filtros de preço e quedas em lojas e categorias
- [x] Faixa de preço automática compartilhada e checkbox de quedas recentes
- [x] Combinar preço, queda e tipo antes da paginação em todas as lojas/categorias
- [x] 43 testes; Nike: 15 quedas → 11 tênis → 6 na faixa; KaBuM: 7 quedas → 2 notebooks → 1 na faixa; Eletrônicos e painel móvel conferidos, recarga preserva filtros; sem publicação

## Descrições e verificação de preços
- [x] Separar frases e tópicos colados na descrição, preservando o conteúdo do parceiro
- [x] Mostrar tempo relativo da última verificação nos cards compartilhados e no produto, sem alterar sincronizações
- [x] 29 testes aprovados; descrição real Nike e selos na home/Nike/Brinox; 375/999/1280 sem overflow, sem publicação

## Disponibilidade e cobertura Mercado Livre
- [x] Preservar busca e acesso direto aos indisponíveis; excluí-los de recomendações e grades
- [x] Distribuir revalidação do catálogo em três grupos diários, preservando trava de 30% e erros como desconhecidos
- [x] Agendamento existente ajustado para 00h/08h/16h Brasília; 1.390 candidatos em grupos 464/463/463; MLB79379848 ausente da home e TVs, presente na busca e acesso direto
- [ ] Revalidação efetiva: Mercado Livre devolveu 403 em 1.382/1.390 consultas de simulação; trava preservou todos os dados, requer recuperação de acesso à API
- [ ] Aplicar a nova distribuição no site publicado (aguarda publicação pelo proprietário)

## Indexação permanente de produtos
- [x] Segurança: lista de autorizações restrita a administradores; leitura pública apenas da decisão de um produto
- [x] Noindex padrão com autorização manual persistente, sem alterar importações ou acesso interno
- [x] Remover todas as URLs de produto do sitemap preservando demais páginas
- [x] 16 testes aprovados; produto acessível com noindex no HTML inicial; sitemap da prévia com 170 URLs e zero produtos

## Correção urgente do login e publicação Facebook
- [x] Conferência transversal: releitura da sessão adiada para fora do aviso de login; falhas do acesso direto ao admin registradas; 11 testes e acesso real a callback/admin/Marketing, recuperação para login confirmada
- [x] Limitar confirmação a 10 segundos, tratar falhas e oferecer tentar novamente / voltar ao login
- [x] Testar retorno autenticado, falha e timeout; conferir início Google e Lovable (autorização externa completa aguarda proprietário)
- [x] Publicação da correção e webhook solicitada após 49 testes e verificação de segurança; conclusão da implantação ainda não confirmada
- [ ] Substituir credenciais pendentes da Página em formulário seguro (proprietário cancelou o formulário)
- [ ] Conectar e ativar Página real em produção (aguarda autorização OAuth do proprietário)

## Marketing: Chatbot & Leads
- [x] OAuth administrativo, páginas com tokens privados e configuração por página (somente Facebook nesta fase)
- [x] Webhook assinado, consentimento/recusa, deduplicação e mensagens recebidas
- [x] Aba e filtros de leads somente leitura; 55 testes e fluxo autenticado com registros temporários, sem envio real
- [ ] Teste real manual: App Secret salvo; aguarda configuração/permissões Meta e disponibilização do retorno cadastrado em produção; não publicar nem enviar nesta implementação

## Marketing: Página do Facebook
- [x] Aba, editor manual com imagem/link e agendamento, edição/cancelamento e histórico
- [x] Armazenamento privado, envio autenticado agendado e uma nova tentativa
- [x] Testes e verificação autenticada: upload, agendar, editar, recarregar, cancelar; desktop e 360/375/390
- [ ] Envio real: aguarda FACEBOOK_PAGE_ID e FACEBOOK_PAGE_ACCESS_TOKEN do proprietário e publicação da nova versão; nenhum post enviado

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

## Filtros por atributo
- [x] Extração por regras (título, ficha técnica, variantes) gravada no índice como attr_* na importação e na correção automática
- [x] Tamanho de Moda/Esportes somando as variantes do mesmo produto
- [x] Filtros nas páginas de tipo e quando exatamente um tipo estiver marcado (departamento, /ofertas, /busca); múltipla escolha com contagem, ordenação natural
- [x] Mostrar só atributos com ≥ 50% de cobertura no tipo; nunca "Sem informação"; celular no painel "Filtrar (N)"
- [x] SEO: combinações com noindex e canonical para a página do tipo
- [x] Carga inicial no catálogo inteiro
- [x] Relatório: tabela por departamento com cobertura, descartados, 15 atributos × 5 exemplos, teste desktop e 360/375/390

## Filtros rodada 3
- [x] Cobertura: RAM (Celulares), Wi-Fi (Roteadores), Frost Free (Geladeiras), Tipo (Ar-condicionado) também da ficha técnica e nomes alternativos
- [x] Kits (2+ itens) fora dos filtros numéricos em todos os tipos; contagem por departamento
- [x] Auditoria 2: bebedouro pet fora de Geladeiras, decidir cortinas de ar, amostra 30 por tipo com filtro
- [x] Tênis: tamanhos numéricos, texto no fim em "Outros"; nota em Gênero sobre variantes
- [x] Proteção: contagem de produtos sem atributos por importação, resumo no admin, aviso >5%, teste por fonte
- [x] Teste ao vivo: Celulares, Roteadores, Geladeiras, Televisores, Tênis

## Filtros rodada 4
- [x] Celulares: "Somente 5G" como caixa única (sem opção "Não")
- [x] Geladeiras: "Somente frost free" como caixa única
- [x] Separar "Roteadores e redes" em "Roteadores Wi-Fi" e "Cabos, switches e adaptadores"; filtro Wi-Fi no primeiro
- [x] Teste ao vivo em compareecompre.com e cobertura nova

## Cabeçalho e home
- [x] Remover "Categorias" do cabeçalho (computador e celular), manter Ofertas, Quedas, Cupons, Blog
- [x] "O que você está procurando?": mesmos 12 cards em carrossel de uma fila (setas, bolinhas, deslize), ~6-7 no computador, ~2 + parcial no celular; testar desktop e 360/375/390 sem rolagem lateral

## Piloto de ofertas do Mercado Livre por EAN
- [x] Tabelas próprias (produtos do piloto, ofertas, vendedores, execuções, interruptor)
- [x] Rotina: casar EAN no catálogo, filtrar (novo, reputação verde, ativo, ≥60% da mediana), 3 mais baratas, 20/s, espera em 429
- [x] Agendamento a cada 5 min (lote de até 40 s) com ciclo de 6 h; ocultar >24 h
- [x] Interruptor e resumo no admin (Sincronização)
- [x] Bloco "Compare as ofertas" na página de produto + aviso de afiliado
- [x] Cliques com fonte e vendedor em Cliques de saída
- [x] Carga inicial, relatório e teste ao vivo em 5 Celulares + 5 Eletrônicos

## Bloco promocional nas páginas de loja
- [x] Versões cupons / quedas / genérico no HTML inicial, entre cabeçalho da loja e produtos
- [x] Filtros /cupons?loja= e /quedas-de-preco?loja=
- [x] Cliques por posição e loja no admin (Cliques)
- [x] Relatório das lojas e testes ao vivo (Brinox, Nike, versão 3; 360/375/390)

## Fundo branco nas páginas públicas
- [x] Fundo da página branco puro (admin intacto), cards brancos com borda um pouco mais forte
- [x] Creme atual só em seções de apoio (Atalhos para economizar, faixa de confiança)
- [x] Conferir contraste em home, departamentos, tipos, loja, produto, ofertas, quedas, cupons e blog

## Marketing: fila de posts do Telegram (@compareecompre_ofertas)
- [x] Segredo TELEGRAM_BOT_TOKEN (pedido ao usuário) + botão "Enviar mensagem de teste"
- [x] Rascunhos a cada 30 min: quedas ≥15%, ML verde ≥5% mais barato, artigos novos do blog
- [x] Legenda por modelo fixo (≤900), link do produto com UTM por post; visitas por post
- [x] Fila no admin: aprovar e enviar / agendar / editar / rejeitar; status
- [x] Regras no envio (preço/estoque, 7 dias, 10/dia, 30 min, 8h–22h, loja/departamento, lojas bloqueadas), envio automático opcional
- [x] Pós-envio: message_id, apagar post; métricas (visitas, cliques, inscritos a cada 6h)
- [x] Pausar todos, log de erros, 1 msg/s e repetição em 429
- [x] Teste: rascunhos reais na fila, nada enviado sem aprovação
- [ ] Primeiro post no formato novo: conferir clique no botão e visita contados (aguarda você aprovar um envio)

## Telegram: novo formato dos posts
- [x] Foto principal 800 px da página (sem miniatura do ML); abaixo de 500 px vai sem foto e marca "imagem pequena"
- [x] Sem URL no texto: botão "👉 Ver oferta" com link curto /o/<código> (302 com UTMs), cliques por post; se o botão falhar, link curto no texto
- [x] Novo tipo "Desconto da loja" (≥30% editável, fora de infantil/licenças/gift cards/assinaturas, 1 por marca/dia, "caiu" só se o "de" está no histórico de 90 dias)
- [x] Texto HTML no formato pedido; destaques ✨ sugeridos por IA só com dados do produto; proibições de urgência/maiúsculas/superlativos
- [x] Rascunhos refeitos e 4 prévias, nada enviado
- [x] Admin: login e-mail/senha, lista de administradores (owner fixo), /auth/criar-conta, aba Administradores

## GitHub sync Awin
- [ ] Gravar via API os arquivos da importação Awin + workflow no repo atual (1 commit)
- [ ] Cancelar rodada antiga, disparar nova e medir tempo
