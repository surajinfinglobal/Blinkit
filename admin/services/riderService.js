import { getAdminAuthHeaders } from "./adminAuthService";
import { API_BASE_URL } from "../../src/services/apiConfig.js";

const mapRider = (rider) => ({
  id: rider._id || rider.id,
  name: rider.name,
  phone: rider.phone,
  status: rider.status || "available",
  mission: rider.mission || null,
  dl: rider.dl || null,
  reg: rider.dl || null,
  hub: rider.hub || null,
  vehicle: rider.vehicle || null,
  shift: rider.shift || null,
});

async function requestRiders(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...getAdminAuthHeaders(),
      ...options.headers,
    },
  });
  const data = await res.json();

  if (!res.ok || !data.success) {
    throw new Error(data.message || "Rider request failed");
  }

  return data;
}

export async function fetchRiders() {
  try {
    const data = await requestRiders("/riders");

    if (!Array.isArray(data.riders)) {
      throw new Error("Riders response is invalid");
    }

    return data.riders.map(mapRider);
  } catch (error) {
    console.error("fetchRiders error:", error);
    throw error;
  }
}

export async function createRider(form) {
  try {
    const data = await requestRiders("/riders", {
      method: "POST",
      body: JSON.stringify({
        name: form.name.trim(),
        phone: form.phone.trim(),
        dl: form.dl.trim(),
        hub: form.hub,
        vehicle: form.vehicle,
        shift: form.shift,
      }),
    });

    if (!data.rider || !(data.rider._id || data.rider.id)) {
      throw new Error("Rider create response is invalid");
    }

    return mapRider(data.rider);
  } catch (error) {
    console.error("createRider error:", error);
    throw error;
  }
}