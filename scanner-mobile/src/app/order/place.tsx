import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";

import { ordersApi } from "../../services/api";
import { useAuth } from "../../services/AuthContext";
import { BrandLogo } from "../../components/LabBrand";

const COLORS = {
  background: "#F7F7F9",
  white: "#FFFFFF",
  purple: "#230A43",
  purpleDark: "#1B0636",
  purpleSoft: "#F6F0FA",
  purpleBorder: "#E8DDF0",
  gold: "#E5B84B",
  goldSoft: "#FFFBEB",
  goldText: "#795B0A",
  text: "#171717",
  secondary: "#737373",
  muted: "#A3A3A3",
  border: "#E5E7EB",
  green: "#159A62",
  greenSoft: "#ECFDF5",
  red: "#D94B63",
  redSoft: "#FEF2F2",
};

type PriceOption = {
  amount: number;
  warranty: string;
};

type ProductOption = {
  category: string;
  name: string;
  price: number;
  warranty?: string;
  priceOptions?: PriceOption[];
  modelPrinting?: boolean;
};

type SelectedStlFile = {
  name: string;
  size?: number;
};

const PRODUCT_CATALOG: ProductOption[] = [
  { category: "CERAMIC", name: "DMLS Regular", price: 500 },
  {
    category: "CERAMIC",
    name: "PFM / Ceramic Crown",
    price: 650,
    warranty: "5 years",
  },
  {
    category: "CERAMIC",
    name: "DMLS / Ceramic",
    price: 750,
    warranty: "10 years",
  },
  {
    category: "CERAMIC",
    name: "DMLS with Ivoclar",
    price: 850,
    warranty: "10 years",
    priceOptions: [
      { amount: 850, warranty: "10 years" },
      { amount: 1000, warranty: "15 years" },
    ],
  },
  { category: "CERAMIC", name: "DMLS metal crown", price: 350 },
  { category: "CERAMIC", name: "Inlay/Onlay/Cast post", price: 350 },

  { category: "ZIRCONIA", name: "Zirconia Regular", price: 850 },
  {
    category: "ZIRCONIA",
    name: "Zirconia Classic",
    price: 1100,
    warranty: "5 Years",
  },
  {
    category: "ZIRCONIA",
    name: "Zirconia Monolithic Classic",
    price: 1300,
    warranty: "10 Years",
  },
  {
    category: "ZIRCONIA",
    name: "Zirconia Premium",
    price: 1800,
    warranty: "15 Years",
  },

  {
    category: "3D ZIRCONIA",
    name: "3D Zirconia Essential Multi",
    price: 1400,
    warranty: "5 Years",
  },
  {
    category: "3D ZIRCONIA",
    name: "3D Zirconia Classic Multi",
    price: 1600,
    warranty: "10 Years",
  },
  {
    category: "3D ZIRCONIA",
    name: "3D Zirconia Premium Multi",
    price: 2000,
    warranty: "15 Years",
  },
  {
    category: "3D ZIRCONIA",
    name: "3D Zirconia Monolithic Multilayered",
    price: 3500,
    warranty: "Life Time warranty",
  },
  {
    category: "3D ZIRCONIA",
    name: "E-Max Zirconia Premium (Zircad)",
    price: 2800,
    warranty: "15 Years",
  },
  {
    category: "3D ZIRCONIA",
    name: "NeoSmile",
    price: 2500,
    warranty: "10 Years",
  },

  {
    category: "IMPLANTS",
    name: "DMLS Implant Crown Screw Retained",
    price: 1800,
    warranty: "5 Years",
  },
  {
    category: "IMPLANTS",
    name: "Zirconia Screw Retained with Ti Base",
    price: 2400,
    warranty: "5 Years",
  },
  {
    category: "IMPLANTS",
    name: "Zirconia Screw Retained without Ti Base",
    price: 1800,
    warranty: "5 Years",
  },
  {
    category: "IMPLANTS",
    name: "Customised Abutment DMLS",
    price: 1500,
    warranty: "5 Years",
  },
  {
    category: "IMPLANTS",
    name: "Cement Retained Bar with zirconia",
    price: 30000,
    warranty: "5 Years",
  },
  {
    category: "IMPLANTS",
    name: "Screw Retained paulo malo DMLS frame work with individual crowns (PFM,Zirconia)",
    price: 40000,
    warranty: "5 Years",
  },

  {
    category: "DENTURES",
    name: "Cast Partial Denture(CPD) Per Arch",
    price: 7000,
  },

  { category: "OTHERS", name: "Night Guard U/L", price: 1200 },
  { category: "OTHERS", name: "Bleaching Tray U/L", price: 600 },
  { category: "OTHERS", name: "Temporary Crown", price: 200 },
  { category: "OTHERS", name: "Mockup Crown", price: 200 },
  {
    category: "OTHERS",
    name: "Model Printing",
    price: 150,
    modelPrinting: true,
  },
];

const CATEGORIES = Array.from(
  new Set(PRODUCT_CATALOG.map((product) => product.category)),
);

function formatCurrency(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function modelPrintingPrice(units: number) {
  if (units <= 1) return 150;
  if (units <= 3) return 200;
  return 300;
}

function formatFileSize(size?: number) {
  if (typeof size !== "number" || !Number.isFinite(size) || size < 0) {
    return "Size not available";
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function parseTeeth(value: string) {
  const tokens = value.trim() ? value.trim().split(/[,\s;]+/) : [];
  const values = tokens.map((token) => Number(token));
  const valid = values.every(
    (tooth) => Number.isInteger(tooth) && tooth > 0,
  );
  return {
    valid,
    teeth: valid ? Array.from(new Set(values)) : [],
  };
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "number-pad" | "decimal-pad" | "phone-pad" | "email-address";
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || label}
        placeholderTextColor={COLORS.muted}
        keyboardType={keyboardType || "default"}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        style={[styles.input, multiline && styles.multilineInput]}
      />
    </View>
  );
}

export default function PlaceOrderScreen() {
  const { user } = useAuth();
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0]);
  const [selectedProduct, setSelectedProduct] = useState(PRODUCT_CATALOG[0]);
  const [selectedPrice, setSelectedPrice] = useState(
    PRODUCT_CATALOG[0].price,
  );
  const [amountText, setAmountText] = useState(
    String(PRODUCT_CATALOG[0].price),
  );
  const [nameOverride, setNameOverride] = useState<string | null>(null);
  const [phoneOverride, setPhoneOverride] = useState<string | null>(null);
  const [clinicOverride, setClinicOverride] = useState<string | null>(null);
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [teethText, setTeethText] = useState("");
  const [quantityText, setQuantityText] = useState("1");
  const [modelUnitsText, setModelUnitsText] = useState("1");
  const [shade, setShade] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedFile, setSelectedFile] = useState<SelectedStlFile | null>(
    null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    message: string;
    orderId?: string;
    historySaved: boolean;
  } | null>(null);

  const displayedName = nameOverride ?? user?.name ?? "";
  const displayedPhone = phoneOverride ?? user?.phone ?? "";
  const displayedClinic =
    clinicOverride ?? user?.organizationName ?? user?.name ?? "";
  const parsedTeeth = useMemo(() => parseTeeth(teethText), [teethText]);
  const isModelPrinting = selectedProduct.modelPrinting === true;
  const modelUnits = Number(modelUnitsText);
  const manualQuantity = Number(quantityText);
  const quantity =
    isModelPrinting
      ? modelUnits
      : parsedTeeth.teeth.length > 0
        ? parsedTeeth.teeth.length
        : manualQuantity;
  const enteredAmount = Number(amountText);
  const totalAmount = isModelPrinting
    ? enteredAmount
    : enteredAmount * quantity;
  const availableProducts = PRODUCT_CATALOG.filter(
    (product) => product.category === activeCategory,
  );

  const selectProduct = (product: ProductOption) => {
    setSelectedProduct(product);
    setSelectedPrice(product.priceOptions?.[0]?.amount || product.price);
    setAmountText(
      String(
        product.modelPrinting
          ? modelPrintingPrice(Number(modelUnitsText) || 1)
          : product.priceOptions?.[0]?.amount || product.price,
      ),
    );
    setFormError(null);
  };

  const selectIvoclarPrice = (option: PriceOption) => {
    setSelectedPrice(option.amount);
    setAmountText(String(option.amount));
  };

  const updateModelUnits = (value: string) => {
    setModelUnitsText(value);
    const units = Number(value);
    if (Number.isInteger(units) && units > 0) {
      setAmountText(String(modelPrintingPrice(units)));
    }
  };

  const pickStlFile = async () => {
    setFormError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset || !asset.name.toLowerCase().endsWith(".stl")) {
        setFormError("Choose a file with the .stl extension.");
        return;
      }

      setSelectedFile({
        name: asset.name,
        size: asset.size,
      });
    } catch (error) {
      console.error("Unable to select STL file:", error);
      setFormError(
        error instanceof Error
          ? `Unable to select file: ${error.message}`
          : "Unable to select the STL file.",
      );
    }
  };

  const submitOrder = async () => {
    setFormError(null);

    if (selectedFile) {
      setFormError(
        "The current order API cannot upload or store STL files. Remove the selected file to submit a JSON-only order.",
      );
      return;
    }

    const patientAgeNumber = Number(patientAge);
    if (!displayedName.trim() || !displayedPhone.trim() || !displayedClinic.trim()) {
      setFormError("Your name, phone, and clinic are required.");
      return;
    }
    if (!patientName.trim()) {
      setFormError("Enter the patient or case name.");
      return;
    }
    if (
      !patientAge.trim() ||
      !Number.isInteger(patientAgeNumber) ||
      patientAgeNumber < 0
    ) {
      setFormError("Enter a valid patient age in years.");
      return;
    }
    if (!parsedTeeth.valid) {
      setFormError("Enter tooth numbers as positive numbers separated by commas.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      setFormError("Enter a unit count of at least 1.");
      return;
    }
    if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
      setFormError("Enter a valid amount greater than ₹0.");
      return;
    }
    const unitAmount = isModelPrinting
      ? enteredAmount / quantity
      : enteredAmount;
    const warranty =
      selectedProduct.priceOptions?.find(
        (option) => option.amount === selectedPrice,
      )?.warranty || selectedProduct.warranty;

    setSubmitting(true);
    try {
      const result = await ordersApi.createOrder({
        name: displayedName.trim(),
        phone: displayedPhone.trim(),
        patientName: patientName.trim(),
        patientAge: patientAgeNumber,
        clinic: displayedClinic.trim(),
        clinicEmail: user?.email || undefined,
        clinicWhatsapp: displayedPhone.trim(),
        product: `${selectedProduct.name} x${quantity}`,
        shade: shade.trim() || undefined,
        selectedTeeth: parsedTeeth.teeth,
        notes: notes.trim() || undefined,
        amount: totalAmount,
        quantity,
        products: [
          {
            name: selectedProduct.name,
            price: unitAmount,
            quantity,
            warranty,
          },
        ],
        metalTrial: false,
        bisqueTrial: false,
        estimatedDelivery: "",
        paymentMode: "postpaid",
        paymentStatus: "pending",
      });
      let historySaved = true;
      try {
        await ordersApi.saveOrderToHistory(result.order);
      } catch (historyError) {
        historySaved = false;
        console.error("Order created but local history could not be saved:", historyError);
      }
      setCreatedOrder({
        message: result.message,
        orderId: result.order.orderId,
        historySaved,
      });
    } catch (error) {
      console.error("Unable to create order:", error);
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to create the order. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={21} color={COLORS.text} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Place Order</Text>
          <Text style={styles.headerSubtitle}>Dental restoration request</Text>
        </View>
        <BrandLogo width={58} />
      </View>

      {createdOrder ? (
        <View style={styles.successScreen}>
          <View style={styles.successIcon}>
            <Ionicons
              name="checkmark"
              size={28}
              color={COLORS.green}
            />
          </View>
          <Text style={styles.successTitle}>Order placed</Text>
          <Text style={styles.successMessage}>{createdOrder.message}</Text>
          {createdOrder.orderId ? (
            <Text style={styles.successOrderId}>#{createdOrder.orderId}</Text>
          ) : null}
          <Text style={styles.successNote}>
            {createdOrder.historySaved
              ? "This order is saved in this device's order history. The Orders tab refreshes when you return."
              : "The server created this order, but local history could not be saved on this device."}
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={styles.successButton}
          >
            <Text style={styles.successButtonText}>Back to Orders</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.infoBanner}>
              <Ionicons
                name="information-circle-outline"
                size={19}
                color={COLORS.goldText}
              />
              <Text style={styles.infoBannerText}>
                STL files can be selected here, but the current backend order
                endpoint cannot upload or store them.
              </Text>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>Patient & clinic</Text>
              </View>
              <Field
                label="Your name"
                value={displayedName}
                onChangeText={setNameOverride}
                placeholder="Required"
              />
              <Field
                label="Phone"
                value={displayedPhone}
                onChangeText={setPhoneOverride}
                placeholder="Required"
                keyboardType="phone-pad"
              />
              <Field
                label="Clinic / lab"
                value={displayedClinic}
                onChangeText={setClinicOverride}
                placeholder="Required"
              />
              <Field
                label="Patient / case name"
                value={patientName}
                onChangeText={setPatientName}
                placeholder="Required"
              />
              <Field
                label="Patient age (years)"
                value={patientAge}
                onChangeText={setPatientAge}
                placeholder="Required"
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="cube-outline"
                    size={17}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>Restoration type</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoryRow}
              >
                {CATEGORIES.map((category) => {
                  const active = category === activeCategory;
                  return (
                    <Pressable
                      key={category}
                      onPress={() => {
                        setActiveCategory(category);
                        const firstProduct = PRODUCT_CATALOG.find(
                          (product) => product.category === category,
                        );
                        if (firstProduct) selectProduct(firstProduct);
                      }}
                      style={[
                        styles.categoryChip,
                        active && styles.categoryChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          active && styles.categoryChipTextActive,
                        ]}
                      >
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {availableProducts.map((product) => {
                const active = selectedProduct.name === product.name;
                const listedPrice = product.priceOptions
                  ? `${formatCurrency(product.priceOptions[0].amount)}–${formatCurrency(
                      product.priceOptions[1].amount,
                    )}`
                  : product.modelPrinting
                    ? "₹150 / ₹200 / ₹300"
                    : formatCurrency(product.price);

                return (
                  <Pressable
                    key={product.name}
                    onPress={() => selectProduct(product)}
                    style={[
                      styles.productOption,
                      active && styles.productOptionActive,
                    ]}
                  >
                    <View style={styles.productCopy}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productWarranty}>
                        {product.priceOptions
                          ? "Choose warranty below"
                          : product.warranty || "No warranty listed"}
                      </Text>
                    </View>
                    <Text style={styles.productPrice}>{listedPrice}</Text>
                    <View
                      style={[
                        styles.selectionMark,
                        active && styles.selectionMarkActive,
                      ]}
                    >
                      {active ? (
                        <Ionicons
                          name="checkmark"
                          size={12}
                          color={COLORS.white}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}

              {selectedProduct.priceOptions ? (
                <View style={styles.priceOptionGroup}>
                  <Text style={styles.fieldLabel}>Price & warranty</Text>
                  <View style={styles.priceOptionRow}>
                    {selectedProduct.priceOptions.map((option) => {
                      const active = selectedPrice === option.amount;
                      return (
                        <Pressable
                          key={option.amount}
                          onPress={() => selectIvoclarPrice(option)}
                          style={[
                            styles.priceOption,
                            active && styles.priceOptionActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.priceOptionAmount,
                              active && styles.priceOptionTextActive,
                            ]}
                          >
                            {formatCurrency(option.amount)}
                          </Text>
                          <Text
                            style={[
                              styles.priceOptionWarranty,
                              active && styles.priceOptionTextActive,
                            ]}
                          >
                            {option.warranty}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {isModelPrinting ? (
                <View style={styles.modelPriceNote}>
                  <Text style={styles.modelPriceNoteText}>
                    Model printing: 1 unit ₹150 · 2–3 units ₹200 · above 3 units
                      ₹300. Prices apply to model printing; free scanning is
                      available.
                  </Text>
                </View>
              ) : null}

              <Field
                label="Tooth numbers (optional, comma separated)"
                value={teethText}
                onChangeText={setTeethText}
                placeholder="e.g. 11, 12"
              />
              {isModelPrinting ? (
                <View style={styles.quantityRow}>
                  <View style={styles.quantityCopy}>
                    <Text style={styles.fieldLabel}>Model units</Text>
                    <Text style={styles.quantityHint}>
                      {quantity > 0 ? `${quantity} unit${quantity === 1 ? "" : "s"}` : "Enter a unit count"}
                    </Text>
                  </View>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() =>
                        updateModelUnits(
                          String(Math.max(1, (modelUnits || 1) - 1)),
                        )
                      }
                      style={styles.stepperButton}
                    >
                      <Ionicons
                        name="remove"
                        size={17}
                        color={COLORS.purple}
                      />
                    </Pressable>
                    <TextInput
                      value={modelUnitsText}
                      onChangeText={updateModelUnits}
                      keyboardType="number-pad"
                      style={styles.quantityInput}
                    />
                    <Pressable
                      onPress={() =>
                        updateModelUnits(String((modelUnits || 0) + 1))
                      }
                      style={styles.stepperButton}
                    >
                      <Ionicons
                        name="add"
                        size={17}
                        color={COLORS.purple}
                      />
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.quantityRow}>
                  <View style={styles.quantityCopy}>
                    <Text style={styles.fieldLabel}>Unit / tooth count</Text>
                    <Text style={styles.quantityHint}>
                      {parsedTeeth.teeth.length > 0
                        ? "Based on selected tooth numbers"
                        : "Choose the number of units"}
                    </Text>
                  </View>
                  <View style={styles.stepper}>
                    <Pressable
                      disabled={parsedTeeth.teeth.length > 0}
                      onPress={() =>
                        setQuantityText(
                          String(Math.max(1, (manualQuantity || 1) - 1)),
                        )
                      }
                      style={[
                        styles.stepperButton,
                        parsedTeeth.teeth.length > 0 && styles.disabledControl,
                      ]}
                    >
                      <Ionicons
                        name="remove"
                        size={17}
                        color={
                          parsedTeeth.teeth.length > 0
                            ? COLORS.muted
                            : COLORS.purple
                        }
                      />
                    </Pressable>
                    <Text style={styles.quantityInput}>
                      {quantity > 0 ? String(quantity) : quantityText}
                    </Text>
                    <Pressable
                      disabled={parsedTeeth.teeth.length > 0}
                      onPress={() =>
                        setQuantityText(String((manualQuantity || 0) + 1))
                      }
                      style={[
                        styles.stepperButton,
                        parsedTeeth.teeth.length > 0 && styles.disabledControl,
                      ]}
                    >
                      <Ionicons
                        name="add"
                        size={17}
                        color={
                          parsedTeeth.teeth.length > 0
                            ? COLORS.muted
                            : COLORS.purple
                        }
                      />
                    </Pressable>
                  </View>
                </View>
              )}

              <Field
                label={isModelPrinting ? "Order amount (₹)" : "Price per unit (₹)"}
                value={amountText}
                onChangeText={setAmountText}
                placeholder="Enter amount"
                keyboardType="decimal-pad"
              />
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Calculated order total</Text>
                <Text style={styles.totalValue}>
                  {Number.isFinite(totalAmount) && totalAmount > 0
                    ? formatCurrency(totalAmount)
                    : "Enter a valid amount"}
                </Text>
              </View>

              <Field
                label="Shade (optional)"
                value={shade}
                onChangeText={setShade}
                placeholder="Enter shade"
              />
              <Field
                label="Notes (optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder="Add case notes"
                multiline
              />
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons
                    name="attach-outline"
                    size={18}
                    color={COLORS.purple}
                  />
                </View>
                <Text style={styles.sectionTitle}>STL file</Text>
              </View>

              <Pressable
                onPress={() => void pickStlFile()}
                style={styles.uploadButton}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={19}
                  color={COLORS.purple}
                />
                <Text style={styles.uploadButtonText}>Upload STL File (.stl)</Text>
              </Pressable>

              {selectedFile ? (
                <View style={styles.selectedFileCard}>
                  <View style={styles.fileIcon}>
                    <Ionicons
                      name="document-text-outline"
                      size={19}
                      color={COLORS.purple}
                    />
                  </View>
                  <View style={styles.fileDetails}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {selectedFile.name}
                    </Text>
                    <Text style={styles.fileSize}>
                      {formatFileSize(selectedFile.size)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSelectedFile(null)}
                    style={styles.removeFileButton}
                    accessibilityRole="button"
                    accessibilityLabel="Remove selected STL file"
                  >
                    <Ionicons
                      name="close-circle"
                      size={23}
                      color={COLORS.red}
                    />
                  </Pressable>
                </View>
              ) : null}

              <View style={styles.uploadWarning}>
                <Ionicons
                  name="warning-outline"
                  size={17}
                  color={COLORS.goldText}
                />
                <Text style={styles.uploadWarningText}>
                  The backend accepts JSON orders only; it cannot upload or
                  store this file. Remove the selected STL file to submit the
                  order without an attachment.
                </Text>
              </View>
            </View>

            {formError ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={COLORS.red}
                />
                <Text style={styles.errorText}>{formError}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.submitBar}>
            <View style={styles.submitSummary}>
              <Text style={styles.submitSummaryLabel}>Order total</Text>
              <Text style={styles.submitSummaryValue}>
                {Number.isFinite(totalAmount) && totalAmount > 0
                  ? formatCurrency(totalAmount)
                  : "—"}
              </Text>
            </View>
            <Pressable
              disabled={submitting || Boolean(selectedFile)}
              onPress={() => void submitOrder()}
              style={[
                styles.submitButton,
                (submitting || selectedFile) && styles.submitButtonDisabled,
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.submitButtonText}>
                  {selectedFile ? "Remove STL to submit" : "Place Order"}
                </Text>
              )}
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 42,
    height: 42,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: COLORS.background,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    marginHorizontal: 8,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  headerSubtitle: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 2,
  },
  formScroll: {
    flex: 1,
  },
  formContent: {
    padding: 14,
    paddingBottom: 22,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderWidth: 1,
    borderColor: "#F1D58B",
    borderRadius: 14,
    backgroundColor: COLORS.goldSoft,
    marginBottom: 12,
  },
  infoBannerText: {
    flex: 1,
    minWidth: 0,
    color: COLORS.goldText,
    fontSize: 11,
    lineHeight: 16,
    marginLeft: 8,
  },
  sectionCard: {
    padding: 15,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    marginBottom: 12,
    shadowColor: "#171717",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 7,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.purpleSoft,
    marginRight: 9,
  },
  sectionTitle: {
    flex: 1,
    minWidth: 0,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  field: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FCFCFD",
    color: COLORS.text,
    fontSize: 13,
  },
  multilineInput: {
    minHeight: 78,
    paddingTop: 12,
  },
  categoryRow: {
    paddingBottom: 12,
    paddingRight: 4,
  },
  categoryChip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    marginRight: 7,
  },
  categoryChipActive: {
    borderColor: COLORS.purple,
    backgroundColor: COLORS.purple,
  },
  categoryChipText: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "700",
  },
  categoryChipTextActive: {
    color: COLORS.white,
  },
  productOption: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    marginBottom: 8,
  },
  productOptionActive: {
    borderColor: COLORS.purple,
    backgroundColor: COLORS.purpleSoft,
  },
  productCopy: {
    flex: 1,
    minWidth: 0,
    marginRight: 7,
  },
  productName: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: "700",
  },
  productWarranty: {
    color: COLORS.secondary,
    fontSize: 9,
    marginTop: 3,
  },
  productPrice: {
    flexShrink: 0,
    color: COLORS.purple,
    fontSize: 10,
    fontWeight: "800",
    marginRight: 7,
  },
  selectionMark: {
    width: 19,
    height: 19,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.white,
  },
  selectionMarkActive: {
    borderColor: COLORS.purple,
    backgroundColor: COLORS.purple,
  },
  priceOptionGroup: {
    marginTop: 3,
    marginBottom: 13,
  },
  priceOptionRow: {
    flexDirection: "row",
    marginTop: 7,
  },
  priceOption: {
    flex: 1,
    minHeight: 53,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    marginRight: 8,
  },
  priceOptionActive: {
    borderColor: COLORS.purple,
    backgroundColor: COLORS.purple,
  },
  priceOptionAmount: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },
  priceOptionWarranty: {
    color: COLORS.secondary,
    fontSize: 9,
    marginTop: 3,
  },
  priceOptionTextActive: {
    color: COLORS.white,
  },
  modelPriceNote: {
    padding: 10,
    borderRadius: 11,
    backgroundColor: COLORS.goldSoft,
    marginBottom: 12,
  },
  modelPriceNoteText: {
    color: COLORS.goldText,
    fontSize: 10,
    lineHeight: 15,
  },
  quantityRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  quantityCopy: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  quantityHint: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 3,
  },
  stepper: {
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    backgroundColor: "#FCFCFD",
  },
  stepperButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledControl: {
    opacity: 0.55,
  },
  quantityInput: {
    minWidth: 35,
    height: 38,
    textAlign: "center",
    textAlignVertical: "center",
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 4,
  },
  totalRow: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.purpleSoft,
    marginBottom: 12,
  },
  totalLabel: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: "600",
  },
  totalValue: {
    color: COLORS.purple,
    fontSize: 14,
    fontWeight: "800",
    marginLeft: 8,
  },
  uploadButton: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.purpleBorder,
    borderRadius: 13,
    backgroundColor: COLORS.purpleSoft,
  },
  uploadButtonText: {
    color: COLORS.purple,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 8,
  },
  selectedFileCard: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    padding: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    marginTop: 10,
  },
  fileIcon: {
    width: 36,
    height: 36,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: COLORS.purpleSoft,
  },
  fileDetails: {
    flex: 1,
    minWidth: 0,
    marginLeft: 9,
  },
  fileName: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "700",
  },
  fileSize: {
    color: COLORS.secondary,
    fontSize: 10,
    marginTop: 3,
  },
  removeFileButton: {
    width: 36,
    height: 38,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
  },
  uploadWarning: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 10,
    borderRadius: 11,
    backgroundColor: COLORS.goldSoft,
    marginTop: 11,
  },
  uploadWarningText: {
    flex: 1,
    minWidth: 0,
    color: COLORS.goldText,
    fontSize: 10,
    lineHeight: 15,
    marginLeft: 7,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    marginBottom: 12,
  },
  errorText: {
    flex: 1,
    minWidth: 0,
    color: COLORS.red,
    fontSize: 11,
    lineHeight: 16,
    marginLeft: 7,
  },
  submitBar: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  submitSummary: {
    flex: 1,
    minWidth: 0,
    marginRight: 10,
  },
  submitSummaryLabel: {
    color: COLORS.secondary,
    fontSize: 10,
  },
  submitSummaryValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 2,
  },
  submitButton: {
    minWidth: 148,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.purple,
  },
  submitButtonDisabled: {
    backgroundColor: "#A8A0B2",
  },
  submitButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
  successScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
    paddingBottom: 30,
  },
  successIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: COLORS.greenSoft,
  },
  successTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 16,
  },
  successMessage: {
    color: COLORS.secondary,
    fontSize: 13,
    textAlign: "center",
    marginTop: 7,
  },
  successOrderId: {
    color: COLORS.purple,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 12,
  },
  successNote: {
    color: COLORS.secondary,
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 14,
  },
  successButton: {
    minWidth: 170,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: COLORS.purple,
    marginTop: 22,
  },
  successButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
});
