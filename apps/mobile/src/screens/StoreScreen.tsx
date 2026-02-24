import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { colors, spacing, typography, radii } from '../theme/tokens';
import api from '../api';

interface StoreItem {
  id: number;
  name: string;
  slug?: string;
  description?: string;
  price?: number;
  priceCoins?: number;
  category?: string;
  emoji?: string;
  type?: string;
}

interface Wallet {
  coins?: number;
  credits?: number;
}

const CATEGORIES = ['All', 'Boosts', 'Coins', 'Credits'];

export default function StoreScreen() {
  const [items, setItems] = useState<StoreItem[]>([]);
  const [wallet, setWallet] = useState<Wallet>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeCategory, setActiveCategory] = useState('All');
  const [purchasing, setPurchasing] = useState<number | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const [storeData, walletData] = await Promise.all([
        api.getStoreItems(),
        api.getWallet().catch(() => ({})),
      ]);
      const storeItems = Array.isArray(storeData) ? storeData : (storeData as any)?.items || [];
      setItems(storeItems);
      setWallet((walletData as Wallet) || {});
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filteredItems = activeCategory === 'All'
    ? items
    : items.filter((i) => (i.category || i.type || '').toLowerCase().includes(activeCategory.toLowerCase()));

  const handlePurchase = async (item: StoreItem) => {
    const slug = item.slug || item.name.toLowerCase().replace(/\s+/g, '-');
    Alert.alert('Confirm Purchase', `Buy ${item.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Buy',
        onPress: async () => {
          setPurchasing(item.id);
          try {
            await api.purchaseItem(slug);
            Alert.alert('Success', `${item.name} purchased!`);
            loadData(true);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Purchase failed');
          } finally {
            setPurchasing(null);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.neon.cyan} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={filteredItems}
        keyExtractor={(item) => String(item.id)}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor={colors.neon.cyan} />}
        ListHeaderComponent={
          <View>
            <GlassCard glowColor="cyan">
              <View style={styles.walletRow}>
                <Text style={styles.walletLabel}>💰 Wallet</Text>
                <View style={styles.walletValues}>
                  <Text style={styles.walletCoins}>🪙 {wallet.coins ?? 0}</Text>
                  <Text style={styles.walletCredits}>💎 {wallet.credits ?? 0}</Text>
                </View>
              </View>
            </GlassCard>
            <View style={styles.categoryBar}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryBtn, activeCategory === cat && styles.categoryBtnActive]}
                  onPress={() => setActiveCategory(cat)}
                >
                  <Text style={[styles.categoryBtnText, activeCategory === cat && styles.categoryBtnTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          <GlassCard>
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🏪</Text>
              <Text style={styles.emptyTitle}>No Items Available</Text>
            </View>
          </GlassCard>
        }
        renderItem={({ item }) => (
          <View style={styles.gridItem}>
            <GlassCard>
              <View style={styles.itemCard}>
                <Text style={styles.itemEmoji}>{item.emoji || '📦'}</Text>
                <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                {item.description && <Text style={styles.itemDesc} numberOfLines={2}>{item.description}</Text>}
                <Text style={styles.itemPrice}>
                  {item.priceCoins ? `🪙 ${item.priceCoins}` : item.price ? `$${(item.price / 100).toFixed(2)}` : 'Free'}
                </Text>
                <TouchableOpacity
                  style={styles.buyBtn}
                  onPress={() => handlePurchase(item)}
                  disabled={purchasing === item.id}
                >
                  {purchasing === item.id ? (
                    <ActivityIndicator size="small" color="#000" />
                  ) : (
                    <Text style={styles.buyBtnText}>Buy</Text>
                  )}
                </TouchableOpacity>
              </View>
            </GlassCard>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingBottom: spacing.xl },
  row: { paddingHorizontal: spacing.xs },
  walletRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  walletLabel: { fontSize: typography.fontSize.lg, fontWeight: '700', color: colors.text.primary },
  walletValues: { flexDirection: 'row', gap: spacing.lg },
  walletCoins: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.neon.cyan },
  walletCredits: { fontSize: typography.fontSize.base, fontWeight: '600', color: colors.neon.purple },
  categoryBar: { flexDirection: 'row', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  categoryBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surface.primary,
    borderWidth: 1,
    borderColor: colors.border.soft,
    alignItems: 'center',
  },
  categoryBtnActive: { backgroundColor: 'rgba(0, 212, 255, 0.15)', borderColor: colors.neon.cyan },
  categoryBtnText: { fontSize: typography.fontSize.xs, color: colors.text.muted, fontWeight: '600' },
  categoryBtnTextActive: { color: colors.neon.cyan },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.lg },
  emptyTitle: { fontSize: typography.fontSize.xl, fontWeight: '700', color: colors.text.primary },
  gridItem: { flex: 1, maxWidth: '50%' },
  itemCard: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
  itemEmoji: { fontSize: 32 },
  itemName: { fontSize: typography.fontSize.sm, fontWeight: '600', color: colors.text.primary, textAlign: 'center' },
  itemDesc: { fontSize: typography.fontSize.xs, color: colors.text.muted, textAlign: 'center' },
  itemPrice: { fontSize: typography.fontSize.sm, fontWeight: '700', color: colors.neon.cyan, marginTop: spacing.xs },
  buyBtn: {
    backgroundColor: colors.neon.cyan,
    borderRadius: radii.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
  },
  buyBtnText: { color: '#000', fontWeight: '700', fontSize: typography.fontSize.sm },
});
