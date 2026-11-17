import * as React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  productTitle?: string
  store?: string
  previousPrice?: string
  currentPrice?: string
  dropPercent?: number
  productUrl?: string
  checkedAt?: string
}

const PriceDropAlertEmail = ({ productTitle, store, previousPrice, currentPrice, dropPercent, productUrl, checkedAt }: Props) => {
  const title = productTitle || 'O produto que você acompanha'
  return (
    <Html lang="pt-BR" dir="ltr">
      <Head />
      <Preview>{`Baixou${dropPercent ? ` ${dropPercent}%` : ''}: ${title}`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>Compare e Compre</Text>
          <Heading style={h1}>O preço baixou{dropPercent ? ` ${dropPercent}%` : ''}</Heading>
          <Text style={product}>{title}</Text>
          <Section style={priceBox}>
            {previousPrice ? <Text style={oldPrice}>Antes: {previousPrice}</Text> : null}
            {currentPrice ? <Text style={newPrice}>Agora: {currentPrice}</Text> : null}
            {store ? <Text style={meta}>Oferta da loja {store}</Text> : null}
            {checkedAt ? <Text style={meta}>Preço verificado em {checkedAt}</Text> : null}
          </Section>
          {productUrl ? <Button href={productUrl} style={button}>Ver o produto</Button> : null}
          <Hr style={hr} />
          <Text style={small}>
            Você recebeu este aviso porque pediu para ser avisado quando o preço deste produto baixasse 5% ou mais no Compare e Compre.
            Os preços podem mudar a qualquer momento na loja; confira o valor final antes de comprar.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: PriceDropAlertEmail,
  subject: (data: Record<string, any>) =>
    `Baixou${data['dropPercent'] ? ` ${data['dropPercent']}%` : ''}: ${String(data['productTitle'] || 'produto que você acompanha').slice(0, 80)}`,
  displayName: 'Aviso de queda de preço',
  previewData: {
    productTitle: 'Fone de ouvido Bluetooth JBL Tune 520BT',
    store: 'Mercado Livre',
    previousPrice: 'R$ 299,90',
    currentPrice: 'R$ 249,90',
    dropPercent: 17,
    productUrl: 'https://compareecompre.com/produto/MLB123',
    checkedAt: '17/11/2026 às 10:00',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '"Plus Jakarta Sans", Arial, sans-serif', color: '#2b2118' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const brand = { fontSize: '14px', fontWeight: 800, color: '#e8661c', margin: '0 0 16px' }
const h1 = { fontSize: '24px', fontWeight: 800, margin: '0 0 8px', color: '#2b2118' }
const product = { fontSize: '16px', lineHeight: '24px', margin: '0 0 16px' }
const priceBox = { backgroundColor: '#fbf6ec', borderRadius: '14px', padding: '16px 20px', margin: '0 0 20px' }
const oldPrice = { fontSize: '14px', color: '#7d6f61', textDecoration: 'line-through', margin: '0 0 4px' }
const newPrice = { fontSize: '22px', fontWeight: 800, color: '#2b2118', margin: '0 0 8px' }
const meta = { fontSize: '13px', color: '#7d6f61', margin: '0 0 2px' }
const button = { backgroundColor: '#e8661c', color: '#ffffff', borderRadius: '12px', padding: '12px 22px', fontWeight: 700, fontSize: '15px', textDecoration: 'none' }
const hr = { borderColor: '#ece4d6', margin: '28px 0 16px' }
const small = { fontSize: '12px', lineHeight: '18px', color: '#7d6f61', margin: 0 }
