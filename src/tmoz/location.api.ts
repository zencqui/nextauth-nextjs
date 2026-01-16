import { BaseApiResponse, ICountry } from 'src/types/api.model';
import uuid from 'react-uuid';
import {
  Autocomplete,
  PlaceDetailsResponse,
  StoreResponse,
} from 'src/types/autocompletePlaces.model';
import { apiLocation, apiStore } from './index.api';
import { handleAxiosError, throwAxiosError } from 'src/utils/apiHelpers';
import { AU_SITE, NZ_SITE } from 'src/utils/constants';

export const getPlaceDetails = async (placeId: string) => {
  return await apiLocation
    .post<BaseApiResponse<PlaceDetailsResponse>>('/Delivery/PlaceDetails/v2', {
      CorrelationId: uuid(),
      RequestId: uuid(),
      PlaceId: placeId,
    })
    .then((r) => r.data)
    .catch(handleAxiosError());
};

// https://developers.google.com/maps/documentation/geocoding/requests-geocoding#Types
// Filter the below data with Types= location and postal_code to get only postcode and suburbs.
export const getPlacesAutocomplete = async (input: string, country: ICountry) =>
  await apiLocation
    .post<Autocomplete>('/Delivery/autocomplete/v1', {
      CorrelationId: uuid(),
      RequestId: uuid(),
      Components: `country:${country}`,
      Input: input,
      types: ['locality', 'postal_code'],
    })
    .then((r) => r.data)
    .catch(throwAxiosError());

export const getStores = async ({
  Longitude,
  Latitude,
  SiteName,
}: {
  Longitude: number;
  Latitude: number;
  SiteName?: string;
}): Promise<StoreResponse> => {
  const storeUrl =
    SiteName?.toUpperCase() === AU_SITE.toUpperCase()
      ? `/store/find/v1`
      : SiteName?.toUpperCase() === NZ_SITE.toUpperCase()
      ? '/store/find/v1/tmg/nz'
      : '/store/find/v1';

  return await apiStore
    .post(storeUrl, {
      CorrelationId: uuid(),
      RequestId: uuid(),
      Longitude,
      Latitude,
    })
    .then((r) => r.data)
    .catch((e) => e);
};