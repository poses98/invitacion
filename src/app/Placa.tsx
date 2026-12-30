import type { ReactNode } from 'react'
export const Placa = ({ children, onClick, espera, href }: { children: ReactNode; onClick?: () => void; espera?: boolean; href?: string }) =>
  href ? <a className="placa" href={href} target="_blank" rel="noreferrer"><span>{children}</span></a>
    : <button type={onClick ? 'button' : 'submit'} className="placa" onClick={onClick} disabled={espera}><span>{children}</span></button>
