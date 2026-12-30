import * as React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  productTitle?: string
  store?: string
  confirmUrl?: string
}

const PriceAlertConfirmEmail = ({ productTitle, store, confirmUrl }: Props) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Confirme seu alerta de preço no Compare e Compre</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>Compare e Compre</Text>
        <Heading style={h1}>Confirme seu alerta</Heading>
        <Text style={text}>
          Recebemos um pedido para avisar este e-mail quando o preço de {productTitle ? <strong>{productTitle}</strong> : 'um produto'}
          {store ? ` (${store})` : ''} cair 5% ou mais.
        </Text>
        <Text style={text}>O alerta só começa a valer depois que você confirmar.</Text>
        {confirmUrl ? <Button href={confirmUrl} style={button}>Confirmar alerta</Button> : null}
        <Hr style={hr} />
        <Text style={small}>
          Se você não pediu este alerta, ignore este e-mail: sem confirmação, o pedido é apagado em 7 dias e você não receberá avisos.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: PriceAlertConfirmEmail,
  subject: 'Confirme seu alerta de preço',
  displayName: 'Confirmação de alerta de preço',
  previewData: {
    productTitle: 'Fone de ouvido Bluetooth JBL Tune 520BT',
    store: 'Mercado Livre',
    confirmUrl: 'https://compareecompre.com/alerta/confirmar?token=exemplo',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: '"Plus Jakarta Sans", Arial, sans-serif', color: '#2b2118' }
const container = { padding: '28px 24px', maxWidth: '560px' }
const brand = { fontSize: '14px', fontWeight: 800, color: '#e8661c', margin: '0 0 16px' }
const h1 = { fontSize: '24px', fontWeight: 800, margin: '0 0 12px', color: '#2b2118' }
const text = { fontSize: '15px', lineHeight: '23px', margin: '0 0 12px' }
const button = { backgroundColor: '#e8661c', color: '#ffffff', borderRadius: '12px', padding: '12px 22px', fontWeight: 700, fontSize: '15px', textDecoration: 'none', marginTop: '8px' }
const hr = { borderColor: '#ece4d6', margin: '28px 0 16px' }
const small = { fontSize: '12px', lineHeight: '18px', color: '#7d6f61', margin: 0 }
