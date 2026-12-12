// Form state for one listing and its conversion to the API's raw-column format.

export interface ListingForm {
  latitude: number | null;
  longitude: number | null;
  neighbourhood_cleansed: string;
  room_type: string;
  property_type: string;
  accommodates: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  bathroomShared: boolean;
  minimum_nights: number;
  maximum_nights: number;
  amenities: string[];
  description: string;
  host_is_superhost: boolean;
  host_identity_verified: boolean;
  host_has_profile_pic: boolean;
}

export const EMPTY_LISTING: ListingForm = {
  latitude: null,
  longitude: null,
  neighbourhood_cleansed: "",
  room_type: "Entire home/apt",
  property_type: "Entire condo",
  accommodates: 2,
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  bathroomShared: false,
  minimum_nights: 1,
  maximum_nights: 365,
  amenities: ["Wifi", "Air conditioning"],
  description: "",
  host_is_superhost: false,
  host_identity_verified: true,
  host_has_profile_pic: true,
};

// Same listing as examples/new_listing.json, for demos.
export const EXAMPLE_LISTING: ListingForm = {
  ...EMPTY_LISTING,
  latitude: 13.7246,
  longitude: 100.565,
  neighbourhood_cleansed: "Khlong Toei",
  room_type: "Entire home/apt",
  property_type: "Entire condo",
  accommodates: 2,
  bedrooms: 1,
  beds: 1,
  bathrooms: 1,
  minimum_nights: 2,
  maximum_nights: 365,
  amenities: ["Wifi", "Air conditioning", "Pool", "Gym", "Kitchen", "Washer", "Elevator"],
  description: "One-bedroom condo, 5 minutes' walk to BTS Asok, rooftop pool and gym.",
};

// Matches the text formats in the Inside Airbnb data ("1 bath", "1.5 shared baths", "Half-bath").
export function bathroomsText(count: number, shared: boolean): string {
  if (count === 0.5) return shared ? "Shared half-bath" : "Half-bath";
  return `${count} ${shared ? "shared " : ""}bath${count === 1 ? "" : "s"}`;
}

export function toApiPayload(f: ListingForm): Record<string, unknown> {
  return {
    latitude: f.latitude,
    longitude: f.longitude,
    neighbourhood_cleansed: f.neighbourhood_cleansed || null,
    room_type: f.room_type,
    property_type: f.property_type || null,
    accommodates: f.accommodates,
    bedrooms: f.bedrooms,
    beds: f.beds,
    bathrooms_text: bathroomsText(f.bathrooms, f.bathroomShared),
    minimum_nights: f.minimum_nights,
    maximum_nights: f.maximum_nights,
    amenities: f.amenities,
    description: f.description.trim() || null,
    host_is_superhost: f.host_is_superhost,
    host_identity_verified: f.host_identity_verified,
    host_has_profile_pic: f.host_has_profile_pic,
  };
}

// The API reports errors as "listing 0: <field> ..."; map them back to form fields.
const FIELD_ALIASES: Record<string, keyof ListingForm> = {
  latitude: "latitude",
  longitude: "longitude",
  neighbourhood_cleansed: "neighbourhood_cleansed",
  room_type: "room_type",
  property_type: "property_type",
  accommodates: "accommodates",
  bedrooms: "bedrooms",
  beds: "beds",
  bathrooms_text: "bathrooms",
  minimum_nights: "minimum_nights",
  maximum_nights: "minimum_nights",
  amenities: "amenities",
  description: "description",
};

export function splitErrors(errors: string[]) {
  const byField: Partial<Record<keyof ListingForm, string>> = {};
  const general: string[] = [];
  for (const raw of errors) {
    const msg = raw.replace(/^listing \d+: /, "");
    const field = msg.match(/^([a-z_]+)/)?.[1];
    const key = field ? FIELD_ALIASES[field] : undefined;
    if (key && !byField[key]) byField[key] = msg.replace(/_/g, " ");
    else general.push(msg);
  }
  return { byField, general };
}
