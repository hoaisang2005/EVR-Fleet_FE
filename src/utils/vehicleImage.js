export const normalizeModelImage = (rawPath) => {
  if (!rawPath) {
    return null;
  }

  let normalized = rawPath.trim();
  if (!normalized) {
    return null;
  }

  if (/^(https?:\/\/|data:image\/)/i.test(normalized)) {
    return normalized;
  }

  normalized = normalized.replace(/\\/g, '/').replace(/^\.\.\//, '/');

  if (normalized.startsWith('/public/')) {
    normalized = normalized.replace('/public', '');
  } else if (normalized.startsWith('public/')) {
    normalized = normalized.replace('public', '');
  }

  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }

  if (!/\.[a-z]{2,4}$/i.test(normalized)) {
    normalized = `${normalized}.jpg`;
  }

  if (normalized.toLowerCase() === '/images/model/vf5.jpg') {
    return '/images/model/vf5.png';
  }
  if (normalized.toLowerCase() === '/images/model/vf8.jpg') {
    return '/images/model/vf8.png';
  }

  return normalized;
};

export const fallbackVehicleImage = (vehicleOrName) => {
  const rawName =
    typeof vehicleOrName === 'string'
      ? vehicleOrName
      : vehicleOrName?.model?.modelName ||
        vehicleOrName?.modelName ||
        vehicleOrName?.model?.vehicleType ||
        vehicleOrName?.vehicleType ||
        vehicleOrName?.model?.brand ||
        '';

  const compact = rawName.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (compact.includes('vf3')) return '/images/model/vf3.jpg';
  if (compact.includes('vf5')) return '/images/model/vf5.png';
  if (compact.includes('vf6')) return '/images/model/vf6.jpg';
  if (compact.includes('vf7')) return '/images/model/vf7.jpg';
  if (compact.includes('vf8')) return '/images/model/vf8.png';
  if (compact.includes('vf9')) return '/images/model/vf9.png';
  if (compact.includes('vfe34') || compact.includes('e34')) return '/images/model/vfe34.jpg';
  if (compact.includes('limo')) return '/images/model/vfLimoGreen.jpg';

  if (compact.includes('urban') || compact.includes('compact') || compact.includes('hatchback')) {
    return '/images/vehicles/urban-compact.svg';
  }
  if (compact.includes('executive') || compact.includes('sedan')) {
    return '/images/vehicles/executive-sedan.svg';
  }
  if (compact.includes('adventure') || compact.includes('suv')) {
    return '/images/vehicles/adventure-suv.svg';
  }

  return '/images/models/default-vehicle.svg';
};

export const getVehicleImage = (vehicle) =>
  normalizeModelImage(vehicle?.model?.imageUrl || vehicle?.imageUrl) ||
  fallbackVehicleImage(vehicle);
