import { FooterTrustSummary } from "@/components/marketplace/HomeTrust";
import { Link } from "@tanstack/react-router";
import { LockKeyhole } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { Button } from '@/components/ui/button';
import { openCookiePreferences } from '@/lib/cookie-consent';
import { SOCIAL_LINKS } from '@/lib/social-links';
import { SOCIAL_ICONS } from './SocialIcons';

const linkClass = "max-md:inline-flex max-md:min-h-11 max-md:items-center text-sm text-footer-muted transition-colors hover:text-footer-accent";

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-footer-border bg-footer text-footer-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:px-8">
        <div>
          <BrandLogo footer />
          <p className="mt-4 max-w-sm text-sm leading-6 text-footer-muted">
            Buscamos nas melhores lojas da internet para você encontrar o menor preço com rapidez e confiança.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-footer-border px-2.5 py-1.5 text-xs font-semibold text-footer-foreground">
              <LockKeyhole className="size-4 text-savings" /> Conexão protegida
            </span>
          </div>
          <FooterTrustSummary />
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-footer-foreground">Sobre</h2>
          <ul className="max-md:space-y-0 space-y-3">
            <li><Link to="/sobre-nos" className={linkClass}>Quem somos</Link></li>
            <li><Link to="/blog" className={linkClass}>Blog</Link></li>
            <li><Link to="/ofertas" className={linkClass}>Ofertas</Link></li>
            <li><Link to="/como-comparamos" className={linkClass}>Como comparamos</Link></li>
            <li><Link to="/lojas-monitoradas" className={linkClass}>Lojas monitoradas</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-footer-foreground">Ajuda e Suporte</h2>
          <ul className="max-md:space-y-0 space-y-3">
            <li><Link to="/busca" className={linkClass}>Buscar produtos</Link></li>
            <li><a href="mailto:contato@compareecompre.com" className={linkClass}>Fale conosco</a></li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-footer-foreground">Legal</h2>
          <ul className="max-md:space-y-0 space-y-3">
            <li><Link to="/termos-de-uso" className={linkClass}>Termos de Uso</Link></li>
            <li><Link to="/politica-de-privacidade" className={linkClass}>Política de Privacidade</Link></li>
            <li><Button variant="link" onClick={openCookiePreferences} className={`${linkClass} h-auto justify-start p-0 font-normal`}>Preferências de cookies</Button></li>
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold text-footer-foreground">Siga a gente</h2>
          <ul className="flex items-center gap-3">
            {SOCIAL_LINKS.map((social) => {
              const Icon = SOCIAL_ICONS[social.id];
              return (
                <li key={social.id}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="inline-flex size-9 items-center justify-center rounded-md text-footer-muted transition-colors hover:text-footer-accent max-md:size-11"
                  >
                    {Icon ? <Icon className="size-4" /> : null}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="border-t border-footer-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs leading-5 text-footer-muted lg:px-8">
          <p>© 2026 Compare e Compre. Todos os direitos reservados.</p>
          <p>Os preços, condições, estoque e entrega são definidos pelas lojas e podem mudar sem aviso. Podemos receber comissão por compras realizadas pelos nossos links.</p>
        </div>
      </div>
    </footer>
  );
}