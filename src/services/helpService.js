import { httpPost } from './http.js';

export const SendRaisehelp = async ({ orderId, issue }) => {
    return httpPost('/help', { orderId, issue });
};


