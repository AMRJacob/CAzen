import { useRef, useState } from 'react'
import { appUrl } from '../lib/supabase'

/** The invitation, laid out as an email to paste, with the one-time link in it. */
export function InviteMail({ email, url }: { email: string; url: string }) {
  const mail = useRef<HTMLDivElement>(null)
  const [copied, setCopied] = useState<'email' | 'link' | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const text = `You are invited to do CA the Zen way:\n\n${url}\n\nThe link is for ${email} only and works once. If it has run out, reply and I will send another.`
  return (
    <div className="access-mail">
      <div className="access-mail-body" ref={mail}>
        <div style={{ fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '15px', lineHeight: 1.5, color: '#2b2d2c' }}>
          <p style={{ margin: '0 0 14px' }}>You are invited to do CA the Zen way:</p>
          <p style={{ margin: '0 0 14px' }}>
            <a href={url} style={{ textDecoration: 'none' }}>
              <img src={`${appUrl()}icon-192.png`} alt="Open CAzen" width={96} height={96} style={{ border: 0, borderRadius: '20px', display: 'block' }} />
            </a>
          </p>
          <p style={{ margin: '0 0 14px' }}>
            <a href={url} style={{ color: '#3f5a48', fontWeight: 600 }}>Open CAzen and choose your password</a>
          </p>
          <p style={{ margin: 0, fontSize: '13px', color: '#6b6f6a' }}>
            The link is for {email} only and works once. If it has run out, reply and I will send another.
          </p>
        </div>
      </div>
      <div className="access-link">
        <button type="button" className="primary" onClick={async () => {
          setFailed(null)
          const html = mail.current?.innerHTML ?? ''
          try {
            // Both forms at once: a mail program takes the laid-out one, anything plainer the text.
            if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
              await navigator.clipboard.write([new ClipboardItem({
                'text/html': new Blob([html], { type: 'text/html' }),
                'text/plain': new Blob([text], { type: 'text/plain' }),
              })])
            } else await navigator.clipboard.writeText(text)
            setCopied('email')
          } catch { setCopied(null); setFailed('Not copied — this browser refused. Select the email above and copy it by hand.') }
        }}>{copied === 'email' ? `Copied for ${email}` : 'Copy the email'}</button>
        <button type="button" onClick={async () => {
          setFailed(null)
          try { await navigator.clipboard.writeText(url); setCopied('link') }
          catch { setCopied(null); setFailed('Not copied — this browser refused.') }
        }}>{copied === 'link' ? 'Link copied' : 'Copy just the link'}</button>
      </div>
      {failed && <p className="small error-text">{failed}</p>}
      <p className="muted small">The link works once and runs out after the time limit Supabase sets on email links.</p>
    </div>
  )
}
