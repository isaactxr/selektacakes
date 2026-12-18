// Funções para geração de links de navegação externos

/**
 * Gera link para o Google Maps com o endereço de destino.
 * Abre o app nativo no celular quando disponível.
 */
export function linkGoogleMaps(endereco: string): string {
  const encoded = encodeURIComponent(endereco)
  return `https://www.google.com/maps/dir/?api=1&destination=${encoded}`
}

/**
 * Gera link para o Waze com o endereço de destino.
 * Abre o app nativo no celular quando disponível.
 */
export function linkWaze(endereco: string): string {
  const encoded = encodeURIComponent(endereco)
  return `https://waze.com/ul?q=${encoded}&navigate=yes`
}

/**
 * Gera link de WhatsApp para envio de mensagem (útil para confirmação de entrega).
 */
export function linkWhatsApp(telefone: string, mensagem: string): string {
  const encoded = encodeURIComponent(mensagem)
  const numero = telefone.replace(/\D/g, '')
  return `https://wa.me/${numero}?text=${encoded}`
}
