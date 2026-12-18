import { useState } from 'react'

export const BRAND_NAME = 'Selekta Cakes'
export const BRAND_DESCRIPTION = 'Bolos e doces artesanais'
export const BRAND_TAGLINE = 'Confeitaria artesanal'
export const BRAND_IMAGE = '/assets/selekta-cake-logo.webp'

export const SELEKTA_CAKE_NAME = 'Selekta Cakes'
export const SELEKTA_CAKE_DOCUMENT = 'CNPJ 24.026.174/0001-91'
export const SELEKTA_CAKE_IMAGE = '/assets/selekta-cake-logo.webp'

export function BrandLogo({ compact = false }) {
  return (
    <div
      className={compact ? 'brand-logo brand-logo-compact' : 'brand-logo'}
      aria-label={BRAND_NAME}
    >
      <img src={BRAND_IMAGE} alt={BRAND_NAME} />
    </div>
  )
}

export function SelektaCakeLogo() {
  const [erroImagem, setErroImagem] = useState(false)

  return (
    <div className="selekta-cake-logo" aria-label={SELEKTA_CAKE_NAME}>
      {!erroImagem && (
        <img
          src={SELEKTA_CAKE_IMAGE}
          alt={SELEKTA_CAKE_NAME}
          onError={() => setErroImagem(true)}
        />
      )}
      <div
        className={
          erroImagem
            ? 'selekta-cake-logo-fallback'
            : 'selekta-cake-logo-fallback hidden'
        }
      >
        <div className="selekta-cake-mark">SELEKTA</div>
        <div className="selekta-cake-subtitle">Cake</div>
      </div>
    </div>
  )
}
