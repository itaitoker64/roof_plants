// Photo capture + upload to the private `plant-photos` bucket.
// Path convention (matches the Storage RLS policy in schema.sql):
//   plant-photos/{user_id}/{uuid}.jpg

import * as ImagePicker from "expo-image-picker";
import * as Crypto from "expo-crypto";
import { supabase } from "./supabase";

export interface PickedPhoto {
  uri: string;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: "images",
  quality: 0.7,
  allowsEditing: false,
  exif: false,
};

export async function takePhoto(): Promise<PickedPhoto | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error("photoPermission");
  const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
  if (result.canceled || !result.assets[0]) return null;
  return { uri: result.assets[0].uri };
}

export async function pickPhoto(): Promise<PickedPhoto | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error("photoPermission");
  const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  if (result.canceled || !result.assets[0]) return null;
  return { uri: result.assets[0].uri };
}

/**
 * Uploads a local photo to Storage and returns its bucket path,
 * which is what the Edge Functions expect as `imagePath`.
 */
export async function uploadPhoto(userId: string, photo: PickedPhoto): Promise<string> {
  const path = `${userId}/${Crypto.randomUUID()}.jpg`;
  const response = await fetch(photo.uri);
  const body = await response.arrayBuffer();
  const { error } = await supabase.storage
    .from("plant-photos")
    .upload(path, body, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

/** Signed URL for displaying a private Storage photo in <Image>. */
export async function photoUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage
    .from("plant-photos")
    .createSignedUrl(path, 60 * 60);
  return data?.signedUrl ?? null;
}
