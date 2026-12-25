import { themedStyles, useColors } from "@/services/appTheme";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Image,
  Alert,
  ScrollView,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";


interface Props {
  mediaUris: string[];
  onMediaChange: (uris: string[]) => void;
}

export default function MediaUploadCard({
  mediaUris,
  onMediaChange,
}: Props) {
  const COLORS = useColors();
  const styles = useStyles();
  const pickMedia = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow gallery access to attach photos or videos."
        );
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images", "videos"],
          allowsMultipleSelection: true,
          selectionLimit: 5,
          quality: 0.8,
        });

      if (!result.canceled) {
        const selectedUris = result.assets.map(
          (asset) => asset.uri
        );

        onMediaChange(
          [...mediaUris, ...selectedUris].slice(0, 5)
        );
      }
    } catch {
      Alert.alert(
        "Upload Error",
        "Unable to open your media gallery."
      );
    }
  };

  const removeMedia = (uri: string) => {
    onMediaChange(
      mediaUris.filter((item) => item !== uri)
    );
  };

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.uploadArea}
        onPress={pickMedia}
      >
        <View style={styles.uploadIcon}>
          <Ionicons
            name="cloud-upload-outline"
            size={27}
            color={COLORS.cyan}
          />
        </View>

        <Text style={styles.uploadTitle}>
          Add Photos or Videos
        </Text>

        <Text style={styles.uploadSubtitle}>
          Tap to browse your gallery
        </Text>

        <Text style={styles.limit}>
          Maximum 5 attachments
        </Text>
      </Pressable>

      {mediaUris.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.previewList}
        >
          {mediaUris.map((uri, index) => (
            <View key={`${uri}-${index}`} style={styles.preview}>
              <Image
                source={{ uri }}
                style={styles.image}
              />

              <Pressable
                style={styles.removeButton}
                onPress={() => removeMedia(uri)}
              >
                <Ionicons
                  name="close"
                  size={14}
                  color={COLORS.onSolid}
                />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      <Text style={styles.footer}>
        Visual evidence helps verify reported road hazards.
      </Text>
    </View>
  );
}

const useStyles = themedStyles(COLORS => StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 17,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  uploadArea: {
    alignItems: "center",
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: "dashed",
    borderRadius: 13,
  },
  uploadIcon: {
    width: 53,
    height: 53,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  uploadTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  uploadSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 6,
  },
  limit: {
    color: COLORS.cyan,
    fontSize: 10,
    marginTop: 10,
  },
  previewList: {
    gap: 10,
    paddingTop: 14,
  },
  preview: {
    position: "relative",
  },
  image: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceLight,
  },
  removeButton: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: COLORS.red,
    justifyContent: "center",
    alignItems: "center",
  },
  footer: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 13,
    textAlign: "center",
  },
}));
