import axios from 'axios';

export async function fetchPlaces(){
  const { data } = await axios.get('/api/places');
  return data; // { center, places }
}

export async function fetchFeedback(id){
  const { data } = await axios.get(`/api/feedback/${id}`);
  return data; // { up, down }
}

export async function postFeedback(placeId, vote){
  const { data } = await axios.post('/api/feedback', { placeId, vote });
  return data; // { ok, up, down }
}

export async function requestOtp(email){
  const { data } = await axios.post('/api/otp/request', { email });
  return data; // { ok, message }
}

// add this
export async function searchPlaces(q){
  const { data } = await axios.get('/api/places/search', { params: { q } });
  return data; // { places }
}


export async function postPlace(payload){
  const { data } = await axios.post('/api/places', payload);
  return data; // created place
}

export async function putPlace(id, payload){
  const { data } = await axios.put(`/api/places/${id}`, payload);
  return data; // updated place
}

export async function deletePlace(id){
  const { data } = await axios.delete(`/api/places/${id}`);
  return data; // { ok, removed }
}
