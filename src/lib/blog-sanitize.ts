import sanitizeHtml from 'sanitize-html';
const SITE_HOSTS = /^(?:www\.)?compareecompre\.(?:com|lovable\.app)$/i;
/** True for absolute links that leave the site (relative, anchor and mailto links stay internal). */
export function isExternalHref(href: string | undefined) {
  if (!href || !/^https?:\/\//i.test(href)) return false;
  try { return !SITE_HOSTS.test(new URL(href).hostname); } catch { return false; }
}
export const sanitizeArticle = (html: string) => sanitizeHtml(html, {allowedTags:['p','br','h2','h3','h4','strong','em','s','blockquote','ul','ol','li','table','thead','tbody','tr','th','td','a','img','hr','pre','code'],allowedAttributes:{a:['href','target','rel'],img:['src','alt','title'],td:['colspan','rowspan'],th:['colspan','rowspan'],ol:['start']},allowedSchemes:['https','http','mailto'],allowProtocolRelative:false,transformTags:{a:(tagName,attribs)=>{
  const { rel: _rel, ...rest } = attribs;
  return { tagName, attribs: isExternalHref(rest['href']) ? { ...rest, rel: 'nofollow noopener' } : rest };
}}});
