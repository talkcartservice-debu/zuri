import * as ImagePicker from 'expo-image-picker';
import api from './api';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

class MediaHandler {
  async requestPermissions() {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        return { granted: false, error: 'Permission to access media library denied' };
      }
      return { granted: true };
    } catch (error) {
      console.error('[MediaHandler] Permission request error:', error);
      return { granted: false, error: error.message };
    }
  }

  async pickImage() {
    try {
      const permissionResult = await this.requestPermissions();
      if (!permissionResult.granted) {
        return { success: false, error: permissionResult.error };
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        allowsMultiple: false,
      });

      if (result.canceled) {
        return { success: false, error: 'Image selection cancelled' };
      }

      const asset = result.assets[0];
      
      const validation = this.validateImage(asset);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      return {
        success: true,
        image: {
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `image_${Date.now()}.jpg`,
          size: asset.fileSize || 0
        }
      };
    } catch (error) {
      console.error('[MediaHandler] Image picker error:', error);
      return { success: false, error: error.message };
    }
  }

  validateImage(image) {
    if (!image.fileSize || image.fileSize > MAX_FILE_SIZE) {
      return {
        valid: false,
        error: `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`
      };
    }

    if (!image.fileName) {
      return {
        valid: false,
        error: 'Invalid file name'
      };
    }

    return { valid: true };
  }

  async uploadMedia(imageUri) {
    try {
      console.log('[MediaHandler] Starting media upload:', imageUri);

      const formData = new FormData();
      
      const fileName = imageUri.split('/').pop();
      const fileType = `image/${fileName.split('.').pop()}`;

      formData.append('image', {
        uri: imageUri,
        type: fileType,
        name: fileName,
      });

      const response = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        timeout: 30000,
      });

      if (response.data && response.data.url) {
        console.log('[MediaHandler] Media uploaded successfully:', response.data.url);
        return {
          success: true,
          mediaUrl: response.data.url,
          publicId: response.data.public_id
        };
      }

      return { success: false, error: 'Upload response invalid' };
    } catch (error) {
      console.error('[MediaHandler] Upload error:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Upload failed'
      };
    }
  }

  async uploadMultipleMedia(imageUris) {
    try {
      const uploadPromises = imageUris.map(uri => this.uploadMedia(uri));
      const results = await Promise.all(uploadPromises);
      
      const successful = results.filter(r => r.success);
      const failed = results.filter(r => !r.success);

      return {
        successful: successful.map(r => r.mediaUrl),
        failed: failed.map(r => r.error),
        hasErrors: failed.length > 0
      };
    } catch (error) {
      console.error('[MediaHandler] Batch upload error:', error);
      return {
        successful: [],
        failed: [error.message],
        hasErrors: true
      };
    }
  }

  getMediaType(mediaUrl) {
    if (!mediaUrl) return 'unknown';
    
    const extension = mediaUrl.split('.').pop().toLowerCase();
    
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) {
      return 'image';
    }
    
    if (['mp4', 'mov', 'avi', 'mkv'].includes(extension)) {
      return 'video';
    }
    
    if (['mp3', 'wav', 'aac', 'm4a'].includes(extension)) {
      return 'audio';
    }
    
    return 'unknown';
  }

  isImage(mediaUrl) {
    return this.getMediaType(mediaUrl) === 'image';
  }

  isVideo(mediaUrl) {
    return this.getMediaType(mediaUrl) === 'video';
  }

  isAudio(mediaUrl) {
    return this.getMediaType(mediaUrl) === 'audio';
  }
}

const mediaHandler = new MediaHandler();
export default mediaHandler;
