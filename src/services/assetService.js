import ServerError from '../assets/Blinkit_Server_Error.webp'

const configuredServerErrorImageUrl = import.meta.env.VITE_SERVER_ERROR_IMAGE_URL?.trim()

export const SERVER_ERROR_IMAGE_URL = configuredServerErrorImageUrl || ServerError