const axios = require('axios');
const logger = require('../config/logger');

const OPENWEATHER_BASE = 'https://api.openweathermap.org/data/2.5';
const API_KEY = process.env.OPENWEATHER_API_KEY;

const SEVERITY_MAP = {
  Thunderstorm: 'high',
  Drizzle: 'low',
  Rain: 'medium',
  Snow: 'medium',
  Tornado: 'critical',
  Squall: 'high',
  Ash: 'high',
  Dust: 'medium',
  Sand: 'medium',
  Fog: 'low',
  Haze: 'low',
  Smoke: 'medium',
  Mist: 'low',
  Clear: 'low',
  Clouds: 'low',
};

const getSeverity = (weatherMain) => SEVERITY_MAP[weatherMain] || 'low';

/**
 * Fetch current weather for coordinates
 */
const fetchWeatherByCoords = async (longitude, latitude) => {
  if (!API_KEY) {
    logger.warn('OpenWeather API key not configured');
    return null;
  }

  try {
    const response = await axios.get(`${OPENWEATHER_BASE}/weather`, {
      params: {
        lat: latitude,
        lon: longitude,
        appid: API_KEY,
        units: 'metric',
      },
      timeout: 5000,
    });

    const data = response.data;
    return {
      main: data.weather[0].main,
      description: data.weather[0].description,
      temp: data.main.temp,
      feelsLike: data.main.feels_like,
      humidity: data.main.humidity,
      windSpeed: data.wind?.speed,
      visibility: data.visibility,
      cityName: data.name,
      country: data.sys?.country,
      severity: getSeverity(data.weather[0].main),
      raw: data,
    };
  } catch (error) {
    logger.error(`Weather API error: ${error.message}`);
    return null;
  }
};

/**
 * Fetch weather alerts for coordinates (requires One Call API)
 */
const fetchWeatherAlerts = async (longitude, latitude) => {
  if (!API_KEY) return [];

  try {
    const response = await axios.get(`${OPENWEATHER_BASE}/onecall`, {
      params: {
        lat: latitude,
        lon: longitude,
        appid: API_KEY,
        exclude: 'minutely,hourly,daily',
      },
      timeout: 5000,
    });

    return response.data.alerts || [];
  } catch (error) {
    // One Call API requires paid plan - gracefully return empty
    logger.debug(`Weather alerts API: ${error.message}`);
    return [];
  }
};

/**
 * Check if weather conditions warrant an alert
 */
const shouldTriggerWeatherAlert = (weatherData) => {
  if (!weatherData) return false;
  const alertConditions = ['Thunderstorm', 'Tornado', 'Squall', 'Snow', 'Rain'];
  return alertConditions.includes(weatherData.main) || weatherData.severity === 'critical';
};

/**
 * Format weather data into alert message
 */
const formatWeatherAlert = (weatherData) => {
  if (!weatherData) return null;
  return {
    title: `Weather Alert: ${weatherData.main} in ${weatherData.cityName}`,
    message: `${weatherData.description}. Temperature: ${Math.round(weatherData.temp)}°C, Wind: ${weatherData.windSpeed || 'N/A'} m/s, Humidity: ${weatherData.humidity}%`,
    severity: weatherData.severity,
  };
};

module.exports = {
  fetchWeatherByCoords,
  fetchWeatherAlerts,
  shouldTriggerWeatherAlert,
  formatWeatherAlert,
};
