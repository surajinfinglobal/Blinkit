import ServerErrorFallback from '../assets/Blinkit_Server_Error.webp'
import { SERVER_ERROR_IMAGE_URL } from '../services/assetService.js'

export default function ServerErrorImage(props) {
  const handleError = (event) => {
    const image = event.currentTarget
    if (image.dataset.fallbackApplied) return

    image.dataset.fallbackApplied = 'true'
    image.src = ServerErrorFallback
  }

  return (
    <img
      {...props}
      src={SERVER_ERROR_IMAGE_URL}
      onError={handleError}
    />
  )
}