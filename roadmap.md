# Roadmap

- [ ] Segurança selecionada: confirmar com o usuário a mudança de identificação nos alertas de preço (cadastro de e-mail alheio e troca de reconfirmação).
- [x] Segurança selecionada: restrições de leitura pública, datas de moderação/aprovação, agendamentos e sitemap; 39 testes passaram, leitura anônima real conferida, produto/blog/sitemap conferidos no navegador sem AdSense interferindo. Não publicado; restrições do Lovable Cloud já aplicadas.

- [x] URLs limpas de blog, categoria e subcategoria respondem 200 sem redirecionar; canônicas limpas.
- [x] Bloco "Guias e Análises do Blog" na home, com autor.
- [x] Trava de 7 dias nas vitrines da home.
- [x] 301 de /quem-somos e /fale-conosco; Mediapartners-Google no robots.txt.
- [ ] Distribuição do blog: até 4 artigos nas subcategorias e lista de artigos com links para comparadores concorrentes (pendente de pedido anterior).
- [ ] Mercado Livre: a API recusa (403, política da aplicação) a consulta de anúncios e preços; chamadas reduzidas, retomada depende de liberação do Mercado Livre para a aplicação.
- [x] Cópias temporárias das páginas públicas, busca por tipo de produto, guias por categoria/tags do blog, página do autor sem redirecionar (publicado).
- [x] Fotos: foto principal vazia dá lugar à primeira foto válida (importação, página de produto e produtos já guardados, todas as lojas); informar recuperados por loja.
- [x] Página de produto: título, navegação e botões alinhados às bordas dos cards de galeria e de preço (desktop e celular).
- [x] Página de produto: card de convite do Telegram abaixo do card de preço, com clique registrado (origem banner-telegram-produto) e UTMs.
- [ ] Fotos: 121 produtos da KaBuM e 133 da Gigantec seguem ocultos porque nenhuma foto carregou no teste em navegador; 1.402 do Carrefour e 1.196 da Tok&Stok só têm a imagem genérica da loja.
- [x] Avaliações de compradores na página de produto, com moderação no painel, estrelas nos cards e parágrafo na Política de Privacidade (publicado).
- [x] Avaliações em seção de largura inteira depois do "Resumo de preços" e link curto embaixo do título (publicado).
- [ ] Avaliações: marcar estrelas para o Google e rever o noindex das páginas de produto ficam para depois, quando o usuário pedir.
- [x] SEO (publicado): categorias do blog com menos de 3 posts em noindex, categorias do blog unificadas com as do site, subcategorias renomeadas, H1 da home, 404 de produto, rotas internas, dados estruturados, canonicals, lastmod no sitemap, rolagem lateral no celular.
- [x] Cache das páginas publicado e medido sem cookies em 18/12/2026: home 2,834 → 0,869 s; blog 2,315 → 1,021 s; sobre-nos 1,349 → 0,962 s. Em todas, miss → fresh; oito redirecionamentos 301 e produto inexistente 404 confirmados ao vivo.
- [ ] Cabeçalho HTTP Cache-Control: continua no-cache, must-revalidate, max-age=0 no site publicado, mesmo em respostas fresh. A cópia interna funciona; não foi confirmada uma configuração da hospedagem que permita alterar esse cabeçalho.


- [x] Remover página pública e links de Cupons; /cupons redireciona 301 para /ofertas (não publicado).
