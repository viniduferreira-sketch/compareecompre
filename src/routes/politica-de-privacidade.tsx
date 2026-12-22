import { createFileRoute } from "@tanstack/react-router";

import { InstitutionalPage } from "@/components/marketplace/InstitutionalPage";
import { Button } from "@/components/ui/button";
import { openCookiePreferences } from "@/lib/cookie-consent";

export const Route = createFileRoute("/politica-de-privacidade")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Política de Privacidade | Compare e Compre" },
      { name: "description", content: "Saiba como o Compare e Compre trata cookies e dados pessoais conforme a LGPD." },
      { property: "og:title", content: "Política de Privacidade | Compare e Compre" },
      { property: "og:description", content: "Informações sobre cookies, segurança, direitos e tratamento de dados." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://compareecompre.com/politica-de-privacidade" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://compareecompre.com/politica-de-privacidade" }],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <InstitutionalPage title="Política de Privacidade" description="Última atualização: 18 de dezembro de 2026.">
      <section>
        <h2>1. Nosso compromisso</h2>
        <p>
          O Compare e Compre respeita a sua privacidade e trata dados pessoais de acordo com a Lei Geral de Proteção de
          Dados Pessoais (Lei nº 13.709/2018 — LGPD). Esta política explica quais informações podem ser coletadas e como
          elas são utilizadas.
        </p>
      </section>
      <section>
        <h2>2. Dados coletados</h2>
        <p>
          Podemos coletar dados técnicos necessários ao funcionamento e à segurança do site, como endereço IP, tipo de
          navegador, dispositivo, páginas acessadas, data e duração da visita. Caso você entre em contato conosco,
          também trataremos os dados que decidir fornecer na mensagem.
        </p>
      </section>
      <section>
        <h2>3. Cookies</h2>
        <p>
          Cookies são pequenos arquivos que um site grava no navegador. Tecnologias semelhantes, como o armazenamento
          local, também podem guardar preferências. No Compare e Compre, a sua escolha é guardada por 12 meses, sem
          identificar você.
        </p>
        <ul>
          <li>
            <strong>Essenciais:</strong> necessários ao funcionamento, à segurança e ao acesso administrativo. Também
            guardam a sua escolha de cookies e permanecem ativos.
          </li>
          <li>
            <strong>Estatísticas:</strong> com sua permissão, o Google Analytics 4 mede visitas, buscas e cliques em
            ofertas. Não enviamos nome, e-mail ou endereço IP como parâmetros de eventos. O Google recebe dados técnicos
            da conexão ao processar as solicitações, conforme sua política.
          </li>
          <li>
            <strong>Publicidade:</strong> o site usa Google AdSense e cookies de terceiros, incluindo Google, para
            exibir anúncios e, conforme sua escolha, personalizá-los. Consulte{" "}
            <a
              href="https://policies.google.com/technologies/ads"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              como o Google usa cookies em anúncios
            </a>
            . Sua escolha de Publicidade é enviada ao Google pelo modo de consentimento.
          </li>
        </ul>
        <p>
          O Google Analytics só é carregado após sua permissão para Estatísticas. Os sinais de consentimento para
          estatísticas e publicidade começam negados e são atualizados conforme sua escolha. Você pode aceitar todos,
          recusar os não essenciais ou escolher cada categoria. Para mudar ou revogar a escolha, use{" "}
          <Button variant="link" className="h-auto p-0 align-baseline" onClick={openCookiePreferences}>
            Preferências de cookies
          </Button>{" "}
          na coluna Legal do rodapé. Ao revogar Estatísticas, paramos os envios ao Analytics e removemos os cookies _ga
          do nosso domínio; dados já recebidos pelo Google não são apagados por essa ação.
        </p>
        <p>
          Ao clicar em um produto e visitar a loja, essa loja ou a rede de afiliados parceira pode gravar cookies
          próprios para registrar a indicação, conforme as políticas deles. A escolha feita aqui controla os scripts
          deste site, não os sites externos. Você também pode excluir cookies nas configurações do navegador.
        </p>
      </section>
      <section>
        <h2>Medições de visita sem cookies</h2>
        <p>
          Nosso provedor de hospedagem coleta estes dados para nós. Essas medições não usam cookies, não armazenam nada
          no dispositivo, não mantêm endereços IP e não identificam visitantes.
        </p>
        <p>
          São registrados páginas visitadas, origem da visita, país, navegador, sistema operacional e tipo de
          dispositivo, tempo de permanência, velocidade de carregamento e erros. Também são registrados cliques em links
          e botões quando permitidos. Dados detalhados são mantidos por 90 dias e resumos diários por um ano.
        </p>
        <p>
          Os cliques aguardam sua permissão para Estatísticas nas regiões de consentimento, incluindo União Europeia e
          Espaço Econômico Europeu, Reino Unido, Suíça e todo o Canadá. Fora dessas regiões, seguem os sinais de
          consentimento do site, que começam negados até sua escolha. O sinal Global Privacy Control do navegador impede
          o registro de cliques mesmo após um aceite. Visitas, tempo de permanência, velocidade e erros continuam sendo
          medidos para todos, sem cookies e sem identificar ninguém. A escolha fica salva no navegador por até 12 meses.
        </p>
      </section>
      <section>
        <h2>4. Finalidades e bases legais</h2>
        <ul>
          <li>Operar, proteger e melhorar o serviço;</li>
          <li>medir o uso e corrigir falhas;</li>
          <li>responder a solicitações enviadas pelo usuário;</li>
          <li>cumprir obrigações legais e exercer direitos;</li>
          <li>mensurar redirecionamentos e comissões de afiliação.</li>
        </ul>
        <p>
          O tratamento poderá se basear na execução do serviço solicitado, no cumprimento de obrigação legal, no
          legítimo interesse ou no consentimento, conforme cada situação.
        </p>
      </section>
      <section>
        <h2>5. Compartilhamento</h2>
        <p>
          Podemos compartilhar dados estritamente necessários com fornecedores de infraestrutura, análise e segurança.
          Ao clicar em uma oferta, você acessa o site da loja responsável e passa a estar sujeito também à política de
          privacidade dessa empresa.
        </p>
      </section>
      <section>
        <h2>6. Segurança e retenção</h2>
        <p>
          Adotamos medidas técnicas e organizacionais razoáveis para proteger os dados. As informações são mantidas
          somente pelo período necessário às finalidades informadas ou ao cumprimento de obrigações legais.
        </p>
      </section>
      <section>
        <h2>7. Seus direitos</h2>
        <p>
          Nos termos da LGPD, você pode solicitar confirmação de tratamento, acesso, correção, anonimização, bloqueio,
          eliminação, portabilidade e informações sobre compartilhamento. Também pode revogar o consentimento quando
          essa for a base legal aplicável.
        </p>
      </section>
      <section>
        <h2>8. Lista de e-mails e alertas de preço</h2>
        <h3 className="mt-4 font-semibold">Lista de e-mails</h3>
        <p>
          Ao entrar na lista, coletamos seu e-mail e a data do aceite, e registramos a versão do texto de consentimento.
          Usamos esses dados para avisar quando os alertas de preço estiverem disponíveis e enviar novidades do Compare
          e Compre. A base legal desse tratamento é o seu consentimento, fornecido ao marcar a caixa de aceite no
          formulário.
        </p>
        <p>
          Mantemos esses dados até o cancelamento. Para revogar o consentimento e solicitar a remoção do seu e-mail,
          escreva para{" "}
          <a
            href="mailto:contato@compareecompre.com"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            contato@compareecompre.com
          </a>
          . Seu e-mail não é vendido nem compartilhado.
        </p>
        <h3 className="mt-4 font-semibold">Alertas de queda de preço</h3>
        <p>
          Ao usar o botão “Avise-me quando o preço baixar” na página de um produto, coletamos seu e-mail, o produto e a
          loja escolhidos, o preço do produto naquele momento (usado como referência) e a data e a versão do texto de
          consentimento que você aceitou.
        </p>
        <p>
          Usamos esses dados apenas para enviar a você um e-mail quando o preço desse produto cair 5% ou mais em relação
          à referência, com o link para a página do produto. Depois de cada aviso, o novo preço passa a ser a
          referência. Esses e-mails não trazem propaganda e não usamos seu e-mail para outras finalidades. A base legal
          é o seu consentimento, dado ao marcar a caixa de aceite no formulário e confirmado pelo botão do e-mail
          “Confirme seu alerta”; o alerta só começa a valer depois dessa confirmação, e pedidos não confirmados em 7
          dias são apagados. Se você pedir um alerta para um produto que já acompanha, mantemos o alerta existente em
          vez de criar outro.
        </p>
        <p>
          Os e-mails são enviados pela infraestrutura de e-mail do nosso provedor de hospedagem, que recebe seu endereço
          e o conteúdo da mensagem somente para fazer a entrega. Todo e-mail traz um link para cancelar o recebimento.
          Você também pode cancelar ou pedir a remoção dos seus dados escrevendo para{" "}
          <a
            href="mailto:contato@compareecompre.com"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            contato@compareecompre.com
          </a>
          . Mantemos os dados do alerta até o cancelamento ou o pedido de remoção. Seu e-mail não é vendido nem
          compartilhado com as lojas.
        </p>
      </section>
      <section>
        <h2>9. Cliques de saída</h2>
        <p>
          Registramos anonimamente os cliques nos links de lojas parceiras para fins estatísticos. Esse registro não
          utiliza cookies nem identificadores persistentes e não armazena dados pessoais, como IP, e-mail ou
          identificação do visitante. Guardamos apenas informações da oferta, do local do clique, do tipo de
          dispositivo, do domínio de referência e, quando disponíveis, códigos de campanha.
        </p>
      </section>
      <section>
        <h2>Avaliações de produtos</h2>
        <p>
          Ao avaliar um produto, guardamos o nome que você informar, a nota, a resposta sobre se o produto resolveu o
          que você precisava e o texto da avaliação, para exibição pública na página do produto, depois de revisados
          pela nossa equipe. Enquanto a avaliação não é aprovada, ela não aparece para nenhum visitante. Não pedimos nem
          guardamos e-mail nas avaliações. Para pedir a remoção de uma avaliação sua, escreva para
          contato@compareecompre.com.
        </p>
      </section>
      <section>
        <h2>10. Contato</h2>
        <p>
          Para exercer seus direitos ou esclarecer dúvidas sobre privacidade, escreva para contato@compareecompre.com.
          Poderemos solicitar informações adicionais para confirmar sua identidade e proteger seus dados.
        </p>
      </section>
    </InstitutionalPage>
  );
}
