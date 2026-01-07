import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Package, ShoppingBag, DollarSign, Users, RefreshCw, AlertCircle, CreditCard, Loader, MessageSquare, Star, Download, Mail } from 'lucide-react';

interface StatusStats {
  count: number;
  total: number;
}

export function AdminDashboard() {
  const { isAdmin, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0,
    todayConfirmedPayments: 0,
    todayConfirmedAmount: 0,
  });
  const [activeOrderStats, setActiveOrderStats] = useState<{
    pending_payment: StatusStats;
    incomplete: StatusStats;
    processing: StatusStats;
  }>({
    pending_payment: { count: 0, total: 0 },
    incomplete: { count: 0, total: 0 },
    processing: { count: 0, total: 0 },
  });
  const [germanyPendingPayment, setGermanyPendingPayment] = useState<StatusStats>({ count: 0, total: 0 });
  const [francePendingPayment, setFrancePendingPayment] = useState<StatusStats>({ count: 0, total: 0 });
  const [austriaPendingPayment, setAustriaPendingPayment] = useState<StatusStats>({ count: 0, total: 0 });
  const [shippedLast7Days, setShippedLast7Days] = useState<StatusStats>({ count: 0, total: 0 });
  const [yesterdayPendingProcessing, setYesterdayPendingProcessing] = useState<StatusStats>({ count: 0, total: 0 });
  const [updatingPrices, setUpdatingPrices] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<string>('');
  const [updateStats, setUpdateStats] = useState<{
    current: number;
    total: number;
    updated: number;
    inserted: number;
    errors: number;
  } | null>(null);
  const [exportingOrders, setExportingOrders] = useState(false);
  const [exportingShipping, setExportingShipping] = useState(false);
  const [exportingShipping2, setExportingShipping2] = useState(false);
  const [exportingGHF6, setExportingGHF6] = useState(false);
  const [exportingJan4, setExportingJan4] = useState(false);
  const [exportingPeggy, setExportingPeggy] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderProgress, setReminderProgress] = useState<string>('');
  const [reminderStats, setReminderStats] = useState<{
    current: number;
    total: number;
    sent: number;
    failed: number;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      navigate('/');
    }
  }, [isAdmin, authLoading, navigate]);

  useEffect(() => {
    if (isAdmin) loadStats();
  }, [isAdmin]);

  const loadStats = async () => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [productsRes, ordersRes, revenueRes, pendingRes, todayPendingPaymentsRes] = await Promise.all([
      supabase.from('products').select('id', { count: 'exact', head: true }),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
      supabase.from('orders').select('total_amount'),
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('orders')
        .select('total_amount')
        .eq('status', 'pending_payment')
        .gte('created_at', todayStart.toISOString())
        .lte('created_at', todayEnd.toISOString()),
    ]);

    const revenue = (revenueRes.data || []).reduce((sum, order) => sum + order.total_amount, 0);
    const todayConfirmedAmount = (todayPendingPaymentsRes.data || []).reduce((sum, order) => sum + (order.total_amount || 0), 0);

    setStats({
      totalProducts: productsRes.count || 0,
      totalOrders: ordersRes.count || 0,
      totalRevenue: revenue,
      pendingOrders: pendingRes.count || 0,
      todayConfirmedPayments: todayPendingPaymentsRes.data?.length || 0,
      todayConfirmedAmount,
    });

    const [pendingPaymentRes, incompleteRes, processingRes, germanyPendingRes, francePendingRes, austriaPendingRes] = await Promise.all([
      supabase.from('orders').select('total_amount').eq('status', 'pending_payment'),
      supabase.from('orders').select('total_amount').eq('status', 'incomplete'),
      supabase.from('orders').select('total_amount').eq('status', 'processing'),
      supabase.from('orders').select('total_amount').eq('status', 'pending_payment').ilike('shipping_country', '%germany%'),
      supabase.from('orders').select('total_amount').eq('status', 'pending_payment').ilike('shipping_country', '%france%'),
      supabase.from('orders').select('total_amount').eq('status', 'pending_payment').ilike('shipping_country', '%austria%'),
    ]);

    const calcStats = (data: { total_amount: number }[] | null): StatusStats => ({
      count: data?.length || 0,
      total: (data || []).reduce((sum, o) => sum + (o.total_amount || 0), 0),
    });

    setActiveOrderStats({
      pending_payment: calcStats(pendingPaymentRes.data),
      incomplete: calcStats(incompleteRes.data),
      processing: calcStats(processingRes.data),
    });

    setGermanyPendingPayment(calcStats(germanyPendingRes.data));
    setFrancePendingPayment(calcStats(francePendingRes.data));
    setAustriaPendingPayment(calcStats(austriaPendingRes.data));

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: shippedOrders } = await supabase
      .from('orders')
      .select('total_amount')
      .eq('status', 'shipped')
      .gte('created_at', sevenDaysAgo.toISOString());

    setShippedLast7Days(calcStats(shippedOrders));

    const yesterdayStart = new Date();
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    yesterdayStart.setHours(0, 0, 0, 0);
    const yesterdayEnd = new Date();
    yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);
    yesterdayEnd.setHours(23, 59, 59, 999);

    const { data: yesterdayOrders } = await supabase
      .from('orders')
      .select('total_amount')
      .in('status', ['pending_payment', 'processing'])
      .gte('created_at', yesterdayStart.toISOString())
      .lte('created_at', yesterdayEnd.toISOString());

    setYesterdayPendingProcessing(calcStats(yesterdayOrders));
  };

  const handleFixPlaceholderPrices = async () => {
    if (!confirm('This will search for real prices for all products currently priced at €29.99. This may take 5-10 minutes. Continue?')) {
      return;
    }

    setUpdatingPrices(true);
    setUpdateProgress('Finding products with placeholder prices...');
    setUpdateStats(null);

    try {
      const { data: productsToFix } = await supabase
        .from('products')
        .select('sku')
        .eq('price', 29.99);

      if (!productsToFix || productsToFix.length === 0) {
        setUpdateProgress('No products need fixing!');
        setUpdatingPrices(false);
        return;
      }

      setUpdateStats({
        current: 0,
        total: productsToFix.length,
        updated: 0,
        inserted: 0,
        errors: 0,
      });

      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lookup-product-price`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      let updated = 0;
      let notFound = 0;

      for (let i = 0; i < productsToFix.length; i++) {
        const product = productsToFix[i];
        setUpdateProgress(`Looking up ${product.sku} (${i + 1}/${productsToFix.length})...`);

        try {
          const response = await fetch(functionUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({ sku: product.sku }),
          });

          const result = await response.json();

          if (result.success && result.updated) {
            updated++;
          } else {
            notFound++;
          }
        } catch (error) {
          console.error(`Error looking up ${product.sku}:`, error);
          notFound++;
        }

        setUpdateStats({
          current: i + 1,
          total: productsToFix.length,
          updated,
          inserted: 0,
          errors: notFound,
        });

        if (i < productsToFix.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }

      setUpdateProgress(`Complete! Updated ${updated} products. ${notFound > 0 ? `${notFound} products not found on either website (likely discontinued).` : ''}`);
      setTimeout(() => {
        loadStats();
        setUpdateProgress('');
        setUpdateStats(null);
      }, 8000);
    } catch (error) {
      console.error('Error fixing prices:', error);
      setUpdateProgress(`Error: ${error instanceof Error ? error.message : 'Failed to fix prices'}`);
      setUpdateStats(null);
    } finally {
      setUpdatingPrices(false);
    }
  };

  const handleExportShippingOrders = async () => {
    setExportingOrders(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const startDate = '2025-12-24';
      const endDate = '2025-12-30';

      const url = `${functionUrl}?status=shipped&start_date=${startDate}&end_date=${endDate}`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export orders');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `shipped_orders_dec_24_30_2025.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting orders:', error);
      alert('Failed to export orders. Please try again.');
    } finally {
      setExportingOrders(false);
    }
  };

  const handleExportJan2And3 = async () => {
    setExportingOrders(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const startDate = '2026-01-02';
      const endDate = '2026-01-03';

      const url = `${functionUrl}?status=pending_payment,processing&start_date=${startDate}&end_date=${endDate}`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export orders');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `pending_processing_orders_jan_2_3_2026.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting orders:', error);
      alert('Failed to export orders. Please try again.');
    } finally {
      setExportingOrders(false);
    }
  };

  const handleExportShippingOrder = async () => {
    setExportingShipping(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const url = `${functionUrl}?order_number=ORD-9GZ7-48QB`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export shipping order');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `shipping_order_ORD-9GZ7-48QB.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting shipping order:', error);
      alert('Failed to export shipping order. Please try again.');
    } finally {
      setExportingShipping(false);
    }
  };

  const handleExportShippingOrder2 = async () => {
    setExportingShipping2(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const url = `${functionUrl}?order_number=ORD-INY0-U7MM`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export shipping order');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `shipping_order_ORD-INY0-U7MM.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting shipping order:', error);
      alert('Failed to export shipping order. Please try again.');
    } finally {
      setExportingShipping2(false);
    }
  };

  const handleExportGHF6Order = async () => {
    setExportingGHF6(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const url = `${functionUrl}?order_number=ORD-GHF6-4I8O`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export order');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `shipping_order_ORD-GHF6-4I8O.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting order:', error);
      alert('Failed to export order. Please try again.');
    } finally {
      setExportingGHF6(false);
    }
  };

  const handleExportJan4Orders = async () => {
    setExportingJan4(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const startDate = '2026-01-04T00:00:00Z';
      const endDate = '2026-01-04T23:59:59Z';

      const url = `${functionUrl}?status=processing,pending_payment&start_date=${startDate}&end_date=${endDate}`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export Jan 4 shipping orders');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      const today = new Date().toISOString().split('T')[0];
      a.download = `shipping_orders_jan4_${today}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting Jan 4 shipping orders:', error);
      alert('Failed to export Jan 4 shipping orders. Please try again.');
    } finally {
      setExportingJan4(false);
    }
  };

  const handleExportPeggyOrders = async () => {
    setExportingPeggy(true);
    try {
      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/export-orders-csv`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const url = `${functionUrl}?customer_email=peggy_spruit@hotmail.com`;

      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error('Failed to export Peggy Spruit orders');
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      const today = new Date().toISOString().split('T')[0];
      a.download = `orders_peggy_spruit_${today}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Error exporting Peggy Spruit orders:', error);
      alert('Failed to export Peggy Spruit orders. Please try again.');
    } finally {
      setExportingPeggy(false);
    }
  };

  const handleSendPaymentReminders = async () => {
    if (!confirm('This will send payment reminders to all Incomplete orders from January 4-5, 2026. Continue?')) {
      return;
    }

    setSendingReminders(true);
    setReminderProgress('Fetching incomplete orders...');
    setReminderStats(null);

    try {
      const jan4Start = new Date('2026-01-04T00:00:00Z');
      const jan5End = new Date('2026-01-05T23:59:59Z');

      const { data: orders, error } = await supabase
        .from('orders')
        .select('id, order_number, customer_email, shipping_country')
        .eq('status', 'incomplete')
        .gte('created_at', jan4Start.toISOString())
        .lte('created_at', jan5End.toISOString())
        .order('created_at');

      if (error || !orders || orders.length === 0) {
        setReminderProgress(error ? `Error: ${error.message}` : 'No incomplete orders found.');
        setSendingReminders(false);
        return;
      }

      setReminderStats({
        current: 0,
        total: orders.length,
        sent: 0,
        failed: 0,
      });

      const functionUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-payment-reminder`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const getLanguage = (country: string): string => {
        const countryLower = country.toLowerCase();
        if (countryLower.includes('germany') || countryLower.includes('deutschland') ||
            countryLower.includes('austria') || countryLower.includes('österreich') ||
            countryLower.includes('osterreich') || countryLower.includes('oesterreich')) {
          return 'de';
        }
        if (countryLower.includes('france')) {
          return 'fr';
        }
        return 'nl';
      };

      let sent = 0;
      let failed = 0;

      for (let i = 0; i < orders.length; i++) {
        const order = orders[i];
        const language = getLanguage(order.shipping_country);

        setReminderProgress(`Sending to ${order.customer_email} (${i + 1}/${orders.length})...`);

        try {
          const response = await fetch(functionUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              orderId: order.id,
              language
            }),
          });

          if (response.ok) {
            sent++;
          } else {
            failed++;
            console.error(`Failed to send reminder for ${order.order_number}`);
          }
        } catch (error) {
          console.error(`Error sending reminder for ${order.order_number}:`, error);
          failed++;
        }

        setReminderStats({
          current: i + 1,
          total: orders.length,
          sent,
          failed,
        });

        if (i < orders.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      setReminderProgress(`Complete! Sent ${sent} reminders. ${failed > 0 ? `Failed: ${failed}` : ''}`);
      setTimeout(() => {
        setReminderProgress('');
        setReminderStats(null);
      }, 10000);
    } catch (error) {
      console.error('Error sending reminders:', error);
      setReminderProgress(`Error: ${error instanceof Error ? error.message : 'Failed to send reminders'}`);
      setReminderStats(null);
    } finally {
      setSendingReminders(false);
    }
  };

  const handleUpdatePrices = async (source: 'brickshop' | '2ttoys') => {
    if (!confirm(`Are you sure you want to update all product prices from ${source === 'brickshop' ? 'Brickshop.nl' : '2ttoys.nl'}? This will take 10-15 minutes.`)) {
      return;
    }

    setUpdatingPrices(true);
    setUpdateProgress(`Fetching themes...`);
    setUpdateStats(null);

    try {
      const { data: themes } = await supabase
        .from('themes')
        .select('id, name, slug')
        .order('name');

      if (!themes || themes.length === 0) {
        setUpdateProgress('No themes found');
        return;
      }

      setUpdateStats({
        current: 0,
        total: themes.length,
        updated: 0,
        inserted: 0,
        errors: 0,
      });

      const functionUrl = source === 'brickshop'
        ? `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scrape-lego-products`
        : `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scrape-2ttoys-products`;

      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      let totalUpdated = 0;
      let totalInserted = 0;
      let totalErrors = 0;

      for (let i = 0; i < themes.length; i++) {
        const theme = themes[i];
        setUpdateProgress(`Processing ${theme.name} (${i + 1}/${themes.length})...`);

        try {
          const payload = source === 'brickshop'
            ? { theme: `lego-${theme.slug}`, themeSlug: theme.slug }
            : { categorySlug: `lego-${theme.slug}` };

          const response = await fetch(functionUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });

          if (response.ok) {
            const result = await response.json();
            totalUpdated += result.updated || 0;
            totalInserted += result.inserted || 0;
            if (result.errors) {
              totalErrors += Array.isArray(result.errors) ? result.errors.length : 1;
            }
          } else {
            totalErrors++;
          }
        } catch (error) {
          console.error(`Error processing ${theme.name}:`, error);
          totalErrors++;
        }

        setUpdateStats({
          current: i + 1,
          total: themes.length,
          updated: totalUpdated,
          inserted: totalInserted,
          errors: totalErrors,
        });

        if (i < themes.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }

      setUpdateProgress(`Complete! Updated ${totalUpdated} products, inserted ${totalInserted} new products. ${totalErrors > 0 ? `Errors: ${totalErrors}` : ''}`);
      setTimeout(() => {
        loadStats();
        setUpdateProgress('');
        setUpdateStats(null);
      }, 8000);
    } catch (error) {
      console.error('Error updating prices:', error);
      setUpdateProgress(`Error: ${error instanceof Error ? error.message : 'Failed to update prices'}`);
      setUpdateStats(null);
    } finally {
      setUpdatingPrices(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
          <p className="text-gray-600">Manage your LEGO store</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 mb-1">{stats.totalProducts}</p>
            <p className="text-gray-600 text-sm">Total Products</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <ShoppingBag className="w-6 h-6 text-green-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 mb-1">{stats.totalOrders}</p>
            <p className="text-gray-600 text-sm">Total Orders</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 mb-1">€{stats.totalRevenue.toFixed(0)}</p>
            <p className="text-gray-600 text-sm">Total Revenue</p>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 mb-1">{stats.pendingOrders}</p>
            <p className="text-gray-600 text-sm">Pending Orders</p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl shadow-sm p-6 mb-8 border border-amber-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-amber-100 rounded-xl flex items-center justify-center">
                <CreditCard className="w-7 h-7 text-amber-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Today's Pending Payments</h3>
                <p className="text-sm text-gray-600">Orders awaiting payment from today</p>
              </div>
            </div>
          </div>
          <div className="flex items-baseline gap-4">
            <div>
              <p className="text-4xl font-bold text-amber-600">€{stats.todayConfirmedAmount.toFixed(2)}</p>
              <p className="text-sm text-gray-500 mt-1">{stats.todayConfirmedPayments} orders pending payment</p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl shadow-sm p-6 mb-8 border border-blue-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center">
                <Loader className="w-7 h-7 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Yesterday's Pending & Processing</h3>
                <p className="text-sm text-gray-600">Orders with pending payment or processing status from yesterday</p>
              </div>
            </div>
          </div>
          <div className="flex items-baseline gap-4">
            <div>
              <p className="text-4xl font-bold text-blue-600">€{yesterdayPendingProcessing.total.toFixed(2)}</p>
              <p className="text-sm text-gray-500 mt-1">{yesterdayPendingProcessing.count} orders</p>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Actieve Bestellingen</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-amber-500">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">In afwachting van betaling</p>
                  <p className="text-2xl font-bold text-gray-900">{activeOrderStats.pending_payment.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">Totale waarde</p>
                <p className="text-lg font-semibold text-amber-600">{activeOrderStats.pending_payment.total.toFixed(2)} EUR</p>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-blue-500">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Loader className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">In verwerking</p>
                  <p className="text-2xl font-bold text-gray-900">{activeOrderStats.processing.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">Totale waarde</p>
                <p className="text-lg font-semibold text-blue-600">{activeOrderStats.processing.total.toFixed(2)} EUR</p>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-5 border-l-4 border-orange-500">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">Incomplete</p>
                  <p className="text-2xl font-bold text-gray-900">{activeOrderStats.incomplete.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">Totale waarde</p>
                <p className="text-lg font-semibold text-orange-600">{activeOrderStats.incomplete.total.toFixed(2)} EUR</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Pending Payment by Country</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-slate-50 to-gray-100 rounded-xl shadow-sm p-6 border-2 border-slate-300">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 bg-slate-200 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">🇩🇪</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">Germany - Pending Payment</p>
                  <p className="text-3xl font-bold text-gray-900">{germanyPendingPayment.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200">
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="text-2xl font-bold text-slate-700">{germanyPendingPayment.total.toFixed(2)} EUR</p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-indigo-100 rounded-xl shadow-sm p-6 border-2 border-blue-300">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 bg-blue-200 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">🇫🇷</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">France - Pending Payment</p>
                  <p className="text-3xl font-bold text-gray-900">{francePendingPayment.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-blue-200">
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="text-2xl font-bold text-blue-700">{francePendingPayment.total.toFixed(2)} EUR</p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-red-50 to-rose-100 rounded-xl shadow-sm p-6 border-2 border-red-300">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 bg-red-200 rounded-lg flex items-center justify-center">
                  <span className="text-2xl">🇦🇹</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-600">Austria - Pending Payment</p>
                  <p className="text-3xl font-bold text-gray-900">{austriaPendingPayment.count}</p>
                </div>
              </div>
              <div className="pt-3 border-t border-red-200">
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="text-2xl font-bold text-red-700">{austriaPendingPayment.total.toFixed(2)} EUR</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl shadow-sm p-6 mb-8 border-2 border-green-300">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-14 h-14 bg-green-200 rounded-xl flex items-center justify-center">
              <Package className="w-7 h-7 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Shipped Orders - Last 7 Days</h3>
              <p className="text-sm text-gray-600">Successfully shipped orders in the last week</p>
            </div>
          </div>
          <div className="flex items-baseline gap-6 mt-4">
            <div>
              <p className="text-4xl font-bold text-green-600">{shippedLast7Days.count}</p>
              <p className="text-sm text-gray-500 mt-1">Orders shipped</p>
            </div>
            <div className="border-l-2 border-green-200 pl-6">
              <p className="text-4xl font-bold text-green-700">{shippedLast7Days.total.toFixed(2)} EUR</p>
              <p className="text-sm text-gray-500 mt-1">Total value</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link
            to="/admin/products"
            className="bg-white rounded-xl shadow-sm p-8 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-blue-100 rounded-xl flex items-center justify-center">
                <Package className="w-8 h-8 text-blue-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Manage Products</h3>
            <p className="text-gray-600">Add, edit, and remove products from your store</p>
          </Link>

          <Link
            to="/admin/orders"
            className="bg-white rounded-xl shadow-sm p-8 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-green-100 rounded-xl flex items-center justify-center">
                <ShoppingBag className="w-8 h-8 text-green-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Manage Orders</h3>
            <p className="text-gray-600">View and process customer orders</p>
          </Link>

          <Link
            to="/admin/contact-submissions"
            className="bg-white rounded-xl shadow-sm p-8 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-pink-100 rounded-xl flex items-center justify-center">
                <MessageSquare className="w-8 h-8 text-pink-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Contact Messages</h3>
            <p className="text-gray-600">View and respond to customer inquiries</p>
          </Link>

          <Link
            to="/admin/reviews"
            className="bg-white rounded-xl shadow-sm p-8 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-yellow-100 rounded-xl flex items-center justify-center">
                <Star className="w-8 h-8 text-yellow-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Review Moderation</h3>
            <p className="text-gray-600">Approve or reject customer reviews</p>
          </Link>

          <div className="bg-white rounded-xl shadow-sm p-8">
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-xl flex items-center justify-center">
                <RefreshCw className={`w-8 h-8 text-emerald-600 ${updatingPrices ? 'animate-spin' : ''}`} />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Update Prices</h3>
            <p className="text-gray-600 mb-4">Sync prices from external sources</p>

            {updateProgress && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
                <div className="font-medium">{updateProgress}</div>
                {updateStats && (
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>Progress:</span>
                      <span className="font-semibold">{updateStats.current}/{updateStats.total} themes</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Updated:</span>
                      <span className="font-semibold text-green-600">{updateStats.updated}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Inserted:</span>
                      <span className="font-semibold text-blue-600">{updateStats.inserted}</span>
                    </div>
                    {updateStats.errors > 0 && (
                      <div className="flex justify-between">
                        <span>Not Found:</span>
                        <span className="font-semibold text-amber-600">{updateStats.errors}</span>
                      </div>
                    )}
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                      <div
                        className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${(updateStats.current / updateStats.total) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col space-y-2">
              <button
                onClick={() => handleUpdatePrices('brickshop')}
                disabled={updatingPrices}
                className="w-full px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {updatingPrices ? 'Updating...' : 'Update All from Brickshop.nl'}
              </button>
              <button
                onClick={handleFixPlaceholderPrices}
                disabled={updatingPrices}
                className="w-full px-4 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {updatingPrices ? 'Fixing...' : 'Fix €29.99 Prices'}
              </button>
              <div className="mt-2 p-2 bg-blue-50 rounded text-xs text-blue-700">
                <p className="font-medium mb-1">💡 Tip:</p>
                <p>Use "Fix €29.99 Prices" to update individual products by looking up their current prices from both sources.</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-8">
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-cyan-100 rounded-xl flex items-center justify-center">
                <Download className="w-8 h-8 text-cyan-600" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Export Orders</h3>
            <p className="text-gray-600 mb-4">Download CSV for shipping company</p>

            <div className="flex flex-col space-y-2">
              <button
                onClick={handleExportShippingOrder}
                disabled={exportingShipping}
                className="w-full px-4 py-2 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingShipping ? 'Exporting...' : 'Export ORD-9GZ7-48QB'}
              </button>
              <button
                onClick={handleExportShippingOrder2}
                disabled={exportingShipping2}
                className="w-full px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingShipping2 ? 'Exporting...' : 'Export ORD-INY0-U7MM'}
              </button>
              <button
                onClick={handleExportGHF6Order}
                disabled={exportingGHF6}
                className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingGHF6 ? 'Exporting...' : 'Export ORD-GHF6-4I8O'}
              </button>
              <button
                onClick={handleExportJan2And3}
                disabled={exportingOrders}
                className="w-full px-4 py-2 bg-cyan-600 text-white rounded-lg font-semibold hover:bg-cyan-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingOrders ? 'Exporting...' : 'Export Jan 2-3, 2026'}
              </button>
              <button
                onClick={handleExportShippingOrders}
                disabled={exportingOrders}
                className="w-full px-4 py-2 bg-teal-600 text-white rounded-lg font-semibold hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingOrders ? 'Exporting...' : 'Export Dec 24-30, 2025'}
              </button>
              <button
                onClick={handleExportJan4Orders}
                disabled={exportingJan4}
                className="w-full px-4 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingJan4 ? 'Exporting...' : 'Export Jan 4, 2026'}
              </button>
              <button
                onClick={handleExportPeggyOrders}
                disabled={exportingPeggy}
                className="w-full px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {exportingPeggy ? 'Exporting...' : 'Export Peggy Spruit'}
              </button>
              <div className="mt-2 p-2 bg-cyan-50 rounded text-xs text-cyan-700">
                <p className="font-medium mb-1">📦 Shipping Export:</p>
                <p>Exports specific orders or date ranges for your shipping company.</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-8">
            <div className="flex items-center justify-between mb-4">
              <div className="w-16 h-16 bg-orange-100 rounded-xl flex items-center justify-center">
                <Mail className={`w-8 h-8 text-orange-600 ${sendingReminders ? 'animate-pulse' : ''}`} />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Payment Reminders</h3>
            <p className="text-gray-600 mb-4">Send reminders to incomplete orders</p>

            {reminderProgress && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-700">
                <div className="font-medium">{reminderProgress}</div>
                {reminderStats && (
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span>Progress:</span>
                      <span className="font-semibold">{reminderStats.current}/{reminderStats.total} emails</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sent:</span>
                      <span className="font-semibold text-green-600">{reminderStats.sent}</span>
                    </div>
                    {reminderStats.failed > 0 && (
                      <div className="flex justify-between">
                        <span>Failed:</span>
                        <span className="font-semibold text-red-600">{reminderStats.failed}</span>
                      </div>
                    )}
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                      <div
                        className="bg-orange-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${(reminderStats.current / reminderStats.total) * 100}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col space-y-2">
              <button
                onClick={handleSendPaymentReminders}
                disabled={sendingReminders}
                className="w-full px-4 py-2 bg-orange-600 text-white rounded-lg font-semibold hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
              >
                {sendingReminders ? 'Sending...' : 'Send Jan 4-5 Reminders'}
              </button>
              <div className="mt-2 p-2 bg-orange-50 rounded text-xs text-orange-700">
                <p className="font-medium mb-1">📧 Email Reminders:</p>
                <p>Sends payment reminders to all incomplete orders from Jan 4-5, 2026 in the customer's language (NL/DE/FR).</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
