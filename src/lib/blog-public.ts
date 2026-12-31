import type { Database } from '@/integrations/supabase/types';
export type BlogArticle = Database['public']['Tables']['posts']['Row'] & {
 category: {id:string;nome:string;slug:string}|null;
 author: {id:string;nome:string;foto_url:string;biografia:string}|null;
 tags: {id:string;nome:string;slug:string}[];
};
export const BLOG_PAGE_SIZE=12;
export const BLOG_ORIGIN='https://compareecompre.com';
/** A blog category page is indexable (and listed in the sitemap) only from this many visible articles; below it stays noindex, follow. */
export const BLOG_CATEGORY_MIN_POSTS=3;
export const isBlogCategoryIndexable=(visiblePosts:number)=>visiblePosts>=BLOG_CATEGORY_MIN_POSTS;
/** Blog categories merged into the site's departments: old addresses redirect permanently (old slug → new slug). */
/**
 * Articles merged into a fuller one on the same subject (2026-12-31): the old address answers 301 to the article that
 * now holds its content, and leaves the sitemap. The merged post itself may stay in the database untouched.
 */
export const RETIRED_BLOG_POST_SLUGS:Readonly<Record<string,string>>={
 'melhor-fone-de-ouvido-bluetooth-como-escolher':'como-escolher-fone-de-ouvido',
 'melhor-cafeteira-como-escolher':'como-escolher-cafeteira',
 'tenis-de-corrida-academia-ou-casual-qual-escolher':'como-escolher-tenis-de-corrida',
 'melhor-protetor-solar-facial-como-escolher':'como-escolher-protetor-solar',
 'melhor-smartphone-intermediario-como-escolher':'como-escolher-celular-custo-beneficio',
 'ssd-nvme-ou-sata-qual-escolher-para-o-seu-pc':'como-escolher-ssd',
 'caixa-de-som-bluetooth-ipx-potencia-rms-e-codec':'como-escolher-caixa-de-som-bluetooth',
 'presentes-de-natal-para-gamers-o-que-vale-a-pena':'presente-de-natal-gamer-como-acertar-sem-errar-plataforma',
 'melhor-air-fryer-como-escolher':'como-escolher-air-fryer',
 'melhor-tenis-de-corrida-como-escolher':'como-escolher-tenis-de-corrida',
};
/** PostgREST list for .not('slug','in',…): retired articles stay out of every public list, related posts and guides. */
export const RETIRED_POST_FILTER=`(${Object.keys(RETIRED_BLOG_POST_SLUGS).join(',')})`;
export const RETIRED_BLOG_CATEGORY_SLUGS:Readonly<Record<string,string>>={'casa-e-cozinha':'casa','moda-e-esporte':'esportes','beleza-e-saude':'beleza',audio:'eletronicos',informatica:'eletronicos',tvs:'eletronicos'};
export function readingMinutes(html:string){return Math.max(1,Math.ceil(html.replace(/<[^>]*>/g,' ').replace(/&[^;]+;/g,' ').trim().split(/\s+/).filter(Boolean).length/200));}
export function blogDate(value:string|null){return value?new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Sao_Paulo'}).format(new Date(value)):'';}
export function blogDatesLabel(publicado_em:string|null,atualizado_em:string|null){
 if(!publicado_em)return `Rascunho · atualizado em ${blogDate(atualizado_em)}`;
 const published=new Date(publicado_em).getTime();
 const updated=atualizado_em?new Date(atualizado_em).getTime():NaN;
 const wasUpdated=Number.isFinite(updated)&&updated>published;
 return `Publicado em ${blogDate(publicado_em)}${wasUpdated?` e atualizado em ${blogDate(atualizado_em)}`:''}`;
}
export function articleImage(url:string){return url.startsWith('/')?`${BLOG_ORIGIN}${url}`:/^https:\/\//.test(url)?url:undefined;}
export function articleHead(post:BlogArticle|undefined,preview=false){
 const url=post?`${BLOG_ORIGIN}/blog/${post.slug}`:BLOG_ORIGIN+'/blog';
 const title=post?.titulo_seo||post?.titulo||'Artigo indisponível';
 const description=post?.descricao_seo?.trim()||post?.resumo?.trim()||(post?`Leia “${post.titulo}” no blog Compare e Compre e confira informações para pesquisar produtos e decidir sua compra.`:'Este artigo não está disponível. Confira os guias e dicas de compra publicados no blog Compare e Compre.');
 const image=post?articleImage(post.imagem_url):undefined;
 return {meta:[{title:`${title} | Compare e Compre`},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'article'},{property:'og:url',content:url},{name:'twitter:card',content:'summary_large_image'},...(preview||!post?[{name:'robots',content:'noindex, nofollow'}]:[]),...(image?[{property:'og:image',content:image},{name:'twitter:image',content:image}]:[])],links:post?[{rel:'canonical',href:url}]:[],scripts:post&&!preview?[{type:'application/ld+json',children:JSON.stringify({'@context':'https://schema.org','@type':'Article',headline:post.titulo,description,datePublished:post.publicado_em,dateModified:post.atualizado_em,...(image?{image:[image]}:{}),...(post.author?{author:{'@type':'Person',name:post.author.nome,...(post.author.foto_url?{image:articleImage(post.author.foto_url)}:{})}}:{}),publisher:{'@type':'Organization',name:'Compare e Compre',url:BLOG_ORIGIN},mainEntityOfPage:url})},{type:'application/ld+json',children:JSON.stringify({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Início',item:BLOG_ORIGIN},{'@type':'ListItem',position:2,name:'Blog',item:BLOG_ORIGIN+'/blog'},{'@type':'ListItem',position:3,name:post.titulo,item:url}]})}]:[]};
}
/** Lists opened with a search (?q=) are noindex, follow and canonicalize to the clean list address. */
export function blogListHead(title:string,path:string,page=1,q='',indexable=true){const url=`${BLOG_ORIGIN}${path}${page>1&&!q?`?pagina=${page}`:''}`;const description=path==='/blog'?'Leia guias de produtos, dicas para avaliar descontos e orientações para comprar em lojas online no blog Compare e Compre.':path.startsWith('/blog/tag/')?`Explore os artigos sobre ${title.replace(/^Tag:\s*/,'')} no Compare e Compre, com guias e dicas para pesquisar produtos antes de comprar.`:`Confira os guias e dicas de ${title.toLowerCase()} no blog Compare e Compre para avaliar produtos e planejar sua compra.`;return {meta:[{title:`${title}${page>1?` — Página ${page}`:''} | Compare e Compre`},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{property:'og:url',content:url},{name:'twitter:card',content:'summary_large_image'},...(q||!indexable?[{name:'robots',content:'noindex, follow'}]:[])],links:[{rel:'canonical',href:url}]};}
/** Search params of blog lists. Defaults (page 1, empty search) are omitted so the clean address answers 200 with no redirect. */
export function blogListSearch(v:Record<string,unknown>):{pagina?:number;q?:string}{const page=Math.max(1,Math.min(100000,Math.floor(Number(v['pagina'])||1))),q=typeof v['q']==='string'?v['q'].trim():'';return {...(q?{q}:{}),...(page>1?{pagina:page}:{})};}
