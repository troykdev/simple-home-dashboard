import { useState } from 'react'
import { Icon } from '../../design/Icon'

/** A camera event picture that degrades to a placeholder if Home Assistant can't serve it. */
export function EventImage({ url }: { url: string }) {
  // Keyed on the URL so a picture that failed once gets a fresh attempt when the next event lands.
  const [failedUrl, setFailedUrl] = useState<string>()
  if (failedUrl === url) {
    return (
      <span className="camera-view__fallback">
        <Icon name="camera" size={28} />
        <span>Picture unavailable</span>
      </span>
    )
  }
  return <img className="camera-view__image" src={url} alt="" onError={() => setFailedUrl(url)} />
}
