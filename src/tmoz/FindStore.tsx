import React, { useEffect, useState } from 'react';
import {
  ComponentRendering,
  Field,
  LinkField,
  useSitecoreContext,
} from '@sitecore-jss/sitecore-jss-nextjs';
import { StoreFinder as StoreFinderUI, IStoreFinderFields } from '@deloitte-tmg/store-finder';
import { Loader } from '@deloitte-tmg/loader';
import { getPlaceDetails, getPlacesAutocomplete, getStores } from 'lib/api/location.api';
import { Autocomplete, StoreResponse } from 'src/types/autocompletePlaces.model';
import { useSiteRegion } from 'src/utils/region';
import { AU_SITE, DEFAULT_LOCATION } from 'src/utils/constants';
import { useCurrentSite } from 'src/utils/useCurrentSite';

interface FindAStore {
  Heading: Field<string>;
  CurrentLocationCTALabel: Field<string>;
  Latitude: Field<string>;
  Longitude: Field<string>;
  StoreId: Field<string>;
  SearchText: Field<string>;
  BackButtonLink: LinkField;
  LoadingMessage: Field<string>;
  NoResultsFoundErrorMessage: Field<string>;
  TrackingData: FindAStoreTrackingData;
}

interface FindAStoreTrackingData {
  event: string;
  searchTerm: string;
}

interface FindAStoreProps {
  rendering: ComponentRendering;
  params: { [key: string]: string };
  fields: FindAStore;
}

const mapModel = (props: FindAStoreProps) => {
  const { fields, params } = props || {};

  const {
    Heading,
    CurrentLocationCTALabel,
    Latitude,
    Longitude,
    SearchText,
    BackButtonLink,
    LoadingMessage,
    NoResultsFoundErrorMessage,
  } = fields || {};

  return {
    params: {
      styleModifier: params?.styleModifier,
      identifier: params?.identifier,
      styles: params?.styles,
    },
    fields: {
      styleModifier: '',
      heading: Heading?.value,
      currentLocationCtaLabel: CurrentLocationCTALabel?.value,
      defaultLattitude: Latitude ? Number(Latitude?.value) : undefined,
      defaultLongitude: Longitude ? Number(Longitude?.value) : undefined,
      autocompletePlaceholder: SearchText?.value,
      onClickBackButtonLink: BackButtonLink?.value?.href ?? '',
      googleMapAPIKey: process.env.NEXT_PUBLIC_TMG_GOOGLE_MAP_API_KEY as string,
      autoCompleteLoadingText: LoadingMessage?.value || 'Loading',
      noResultsText: NoResultsFoundErrorMessage?.value || 'No results found',
    } satisfies Partial<IStoreFinderFields>,
  };
};

export const Default = (props: FindAStoreProps): React.JSX.Element => {
  const _props = mapModel(props);
  const [selectedStoreId, setSelectedStoreId] = useState(props.fields.StoreId.value);
  const { sitecoreContext } = useSitecoreContext();
  const defaultLocation =
    DEFAULT_LOCATION[
      (sitecoreContext?.site?.name?.toLocaleLowerCase() as keyof typeof DEFAULT_LOCATION) || AU_SITE
    ];
  const { defaultLattitude = defaultLocation?.lat, defaultLongitude = defaultLocation?.long } =
    _props?.fields || {};

  const { siteRegion } = useSiteRegion();
  const [loading, setLoading] = useState(true);
  const [autocompleteResponse, setAutocompleteResponse] = useState<Autocomplete>();
  const [stores, setStores] = useState<StoreResponse>();
  const [autocompleteLoading, setAutoCompleteLoading] = useState(false);
  const [position, setPosition] = useState({
    defaultLattitude: defaultLattitude === 0 ? defaultLocation.lat : defaultLattitude,
    defaultLongitude: defaultLongitude === 0 ? defaultLocation.long : defaultLongitude,
  });

  const initialTrackingData: FindAStoreTrackingData = {
    event: 'store_finder_search',
    searchTerm: '',
  };

  const { siteName } = useCurrentSite();

  const [trackingData, setTrackingData] = useState<FindAStoreTrackingData>(initialTrackingData);
  const handleTrackingEvent = () => {
    if (typeof window === 'undefined') return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      ...trackingData,
    });
  };

  useEffect(() => {
    if (trackingData.searchTerm) {
      handleTrackingEvent();
    }
  }, [trackingData]);

  // get stores based on default lat and long upon render
  useEffect(() => {
    getStores({
      Latitude: position?.defaultLattitude,
      Longitude: position?.defaultLongitude,
      SiteName: siteName,
    }).then((storesResponse) => {
      if (storesResponse?.Data?.Stores?.some((obj) => obj.StoreId === selectedStoreId)) {
        setStores({
          ...storesResponse,
          Data: {
            Stores:
              storesResponse?.Data?.Stores?.filter((store) => store.StoreId === selectedStoreId) ||
              [],
          },
        });
      } else {
        setStores(storesResponse);
      }

      setLoading(false);
    });
  }, [position?.defaultLattitude, position?.defaultLongitude, selectedStoreId]);

  const onAutoCompleteSearchUpdate = async (searchText: string) => {
    if (searchText?.length < 3) return;

    try {
      setAutoCompleteLoading(true);
      const autocompleteResponseObj = await getPlacesAutocomplete(searchText, siteRegion || 'AU');

      setAutocompleteResponse(autocompleteResponseObj);
    } catch (error) {
      console.error('An error has occurred while fetching autocomplete places', error);
    } finally {
      setAutoCompleteLoading(false);
    }
  };

  const onAutoCompleteOptionSelect = async (placeId: string) => {
    const { Data } = await getPlaceDetails(placeId);
    const { Latitude, Longitude } = Data?.Coordinate || {};
    if (!Latitude || !Longitude) return;

    if (selectedStoreId) {
      const currentUrl = window.location.href;

      const updatedUrl = currentUrl.replace(/\/[^/]+$/, '');
      window.history.replaceState({}, '', updatedUrl);
    }
    setTrackingData((prevState) => ({
      ...prevState,
      searchTerm: autocompleteResponse?.Data.Predictions.find(
        (prediction) => prediction.PlaceId === placeId
      )?.Description as string,
    }));

    setPosition({ defaultLattitude: Latitude, defaultLongitude: Longitude });

    const storesResponse = await getStores({ Latitude, Longitude, SiteName: siteName });
    setStores(storesResponse);
    setSelectedStoreId('');
  };

  // grab user device's lat and long using navigation browser function and refetch stores data
  const onClickCurrentLocationButton = () => {
    navigator.geolocation.getCurrentPosition(async (position) => {
      setLoading(true);
      const Latitude = position?.coords?.latitude;
      const Longitude = position?.coords?.longitude;
      if (selectedStoreId) {
        const currentUrl = window.location.href;

        const updatedUrl = currentUrl.replace(/\/[^/]+$/, '');
        window.history.replaceState({}, '', updatedUrl);
      }

      setPosition({ defaultLattitude: Latitude, defaultLongitude: Longitude });

      const storesResponse = await getStores({ Latitude, Longitude, SiteName: siteName });
      setStores(storesResponse);
      setSelectedStoreId('');
      setLoading(false);

      setTrackingData((prevState) => ({
        ...prevState,
        searchTerm: `Heading: ${position?.coords?.heading ?? ''},Latitude: ${
          position?.coords?.latitude ?? ''
        }, Longitude: ${position?.coords?.longitude ?? ''}`,
      }));
    });
  };

  // navigate to previous page link provided by sitecore
  const onClickStoreNameLink = async (storeId: string) => {
    if (stores && stores?.Data?.Stores.length > 1) {
      const store = stores?.Data?.Stores?.find((store) => store.StoreId === storeId);
      const selectedStoreName = store?.StoreName.replaceAll(' ', '');
      if (selectedStoreId) {
        const currentUrl = window.location.href;

        const updatedUrl = currentUrl.replace(/\/[^/]+$/, `/${selectedStoreName}`);
        window.location.href = updatedUrl;
      } else {
        window.location.href += `/${selectedStoreName}`;
      }
    }
  };

  if (loading)
    return (
      <div style={{ minHeight: '80svh', display: 'grid', placeItems: 'center', width: '100svw' }}>
        <Loader
          params={{
            identifier: 'loader',
            styles: 'loader--center',
          }}
          fields={{
            content: '',
          }}
        />
      </div>
    );

  return (
    <StoreFinderUI
      {..._props}
      fields={{
        ..._props?.fields,
        ...position,
        selectedStoreId,
        autoCompleteLoading: autocompleteLoading,
        onAutoCompleteSearchUpdate,
        autocompleteResponse,
        onAutoCompleteOptionSelect,
        stores,
        onClickCurrentLocationButton,
        onClickStoreNameLink,
      }}
    />
  );
};