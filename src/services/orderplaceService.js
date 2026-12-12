
import { API_BASE_URL } from './apiConfig.js';
import { httpGet } from './http.js';

export const getOrderPricingConfig = async () => {
  const data = await httpGet('/orders/pricing-config');
  const pricing = data?.pricing;
  if (
    !pricing ||
    ![pricing.handlingFee, pricing.deliveryFee, pricing.freeDeliveryAt].every(
      (value) => Number.isFinite(value) && value >= 0
    )
  ) {
    throw new Error('Pricing configuration is invalid');
  }
  return pricing;
};

export const placeOrderAPI = async (payload) => {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API_BASE_URL}/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Order place nahi ho saka");
  }

  return data;
};


export const getMyOrdersAPI = async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    throw new Error("Please log in to view your orders.");
  }

  const response = await fetch(`${API_BASE_URL}/orders/my-orders`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Orders fetch failed");
  }
  if (!data.success || !Array.isArray(data.orders)) {
    throw new Error("Orders response is invalid");
  }

  return data.orders;
};


export const cancelOrderAPI = async (orderId) => {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/cancel`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Order cancel nahi hua');
  }
  return data;
};