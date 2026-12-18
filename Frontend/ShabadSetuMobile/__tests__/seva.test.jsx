import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import RazorpayCheckout from 'react-native-razorpay';
import { Share } from 'react-native';
import { UserPreferencesProvider } from '../src/context/UserPreferencesContext';
import { SevaScreen } from '../src/screens/SevaScreen';
import { sevaApi } from '../src/services/sevaApi';

const renderSevaScreen = async (navigationOverrides = {}) => {
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    ...navigationOverrides,
  };

  let tree;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <UserPreferencesProvider>
        <SevaScreen navigation={navigation} />
      </UserPreferencesProvider>,
    );
  });

  return { tree, navigation };
};

const collectAllText = node => {
  if (!node) return '';
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (node.type === 'Text' && Array.isArray(node.children)) {
    return node.children.map(collectAllText).join('');
  }
  if (Array.isArray(node.children)) {
    return node.children.map(collectAllText).join(' ');
  }
  return '';
};

describe('SevaScreen UI and Razorpay flow', () => {
  jest.setTimeout(15000);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders header, heading, preset chips (₹100, ₹500, ₹1,000, Other), bottom disclosure, and no monthly option', async () => {
    const { tree } = await renderSevaScreen();
    const fullText = collectAllText(tree.toJSON());

    expect(fullText).toContain('Seva');
    expect(fullText).toContain('Support our mission. Serve millions.');
    expect(fullText).toContain('₹100');
    expect(fullText).toContain('₹500');
    expect(fullText).toContain('₹1,000');
    expect(fullText).toContain('Other');
    expect(fullText).not.toContain('Monthly');
    expect(fullText).not.toContain('/month');
    expect(fullText).toContain('Donate');
    expect(fullText).toContain('Other Ways to Do Seva');
    expect(fullText).toContain('Spread the word');
    expect(fullText).toContain('Where Your Seva Goes');
    expect(fullText).toContain(
      'Your contribution helps us develop, maintain and promote ShabadSetu',
    );
  });

  test('switches preset amounts cleanly without recurring suffix', async () => {
    const { tree } = await renderSevaScreen();
    const root = tree.root;

    const btn500 = root.findByProps({ testID: 'seva-preset-500' });
    await act(async () => {
      btn500.props.onPress();
    });

    const displayed = root.findAll(
      n => n.props.testID === 'seva-displayed-amount',
    )[0];
    expect(collectAllText(displayed)).toContain('500');
    expect(collectAllText(tree.toJSON())).not.toContain('/month');
  });

  test('creates one-time backend order, opens Razorpay Checkout, and verifies payment signature', async () => {
    const createSpy = jest
      .spyOn(sevaApi, 'createOrder')
      .mockResolvedValueOnce({
        orderId: 'order_abc123',
        amount: 50000,
        currency: 'INR',
        keyId: 'rzp_test_public123',
      });
    const verifySpy = jest
      .spyOn(sevaApi, 'verifyPayment')
      .mockResolvedValueOnce({
        verified: true,
        orderId: 'order_abc123',
        paymentId: 'pay_xyz789',
      });
    RazorpayCheckout.open.mockResolvedValueOnce({
      razorpay_order_id: 'order_abc123',
      razorpay_payment_id: 'pay_xyz789',
      razorpay_signature: 'valid_hmac_sig',
    });

    const { tree } = await renderSevaScreen();
    const root = tree.root;

    const btn500 = root.findByProps({ testID: 'seva-preset-500' });
    await act(async () => {
      btn500.props.onPress();
    });

    const donateBtn = root.findByProps({ testID: 'seva-donate-button' });
    await act(async () => {
      await donateBtn.props.onPress();
    });

    expect(createSpy).toHaveBeenCalledWith({
      amountRupees: 500,
    });
    expect(RazorpayCheckout.open).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'rzp_test_public123',
        order_id: 'order_abc123',
        amount: '50000',
        currency: 'INR',
        theme: expect.objectContaining({
          color: '#1E4639',
          backdrop_color: '#F6F2E8',
        }),
      }),
    );
    expect(verifySpy).toHaveBeenCalledWith({
      razorpay_order_id: 'order_abc123',
      razorpay_payment_id: 'pay_xyz789',
      razorpay_signature: 'valid_hmac_sig',
    });

    const statusBanner = root.findByProps({ testID: 'seva-status-banner' });
    expect(collectAllText(statusBanner)).toContain('pay_xyz789');
    expect(collectAllText(statusBanner)).toContain('Receipt');

    const receiptModal = root.findByProps({ testID: 'seva-result-modal' });
    const modalText = collectAllText(receiptModal);
    expect(modalText).toContain('Seva Contribution Received');
    expect(modalText).toContain('pay_xyz789');
    expect(modalText).toContain('Verified');

    createSpy.mockRestore();
    verifySpy.mockRestore();
  });

  test('displays professional failure modal with Try Again action when payment verification fails', async () => {
    const createSpy = jest.spyOn(sevaApi, 'createOrder').mockResolvedValueOnce({
      orderId: 'order_fail1',
      amount: 10000,
      currency: 'INR',
      keyId: 'rzp_test_public123',
    });
    RazorpayCheckout.open.mockRejectedValueOnce(new Error('Bank timeout'));

    const { tree } = await renderSevaScreen();
    const root = tree.root;
    const donateBtn = root.findByProps({ testID: 'seva-donate-button' });

    await act(async () => {
      await donateBtn.props.onPress();
    });

    const resultModal = root.findByProps({ testID: 'seva-result-modal' });
    const modalText = collectAllText(resultModal);
    expect(modalText).toContain('Payment Not Completed');
    expect(modalText).toContain('Try Again');

    createSpy.mockRestore();
  });

  test('triggers Share sheet for Spread the word and closes on header close tap', async () => {
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValueOnce({ action: 'sharedAction' });

    const { tree, navigation } = await renderSevaScreen();
    const root = tree.root;

    const spreadBtn = root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        collectAllText(n).includes('Spread the word'),
    )[0];
    await act(async () => {
      await spreadBtn.props.onPress();
    });
    expect(shareSpy).toHaveBeenCalled();

    const closeBtn = root.findByProps({
      accessibilityLabel: 'Close Seva screen',
    });
    await act(async () => {
      closeBtn.props.onPress();
    });
    expect(navigation.goBack).toHaveBeenCalled();

    shareSpy.mockRestore();
  });

  test('posts one-time order request to deployed shabad-setu-app backend URL', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          orderId: 'order_live_1',
          amount: 10000,
          currency: 'INR',
          keyId: 'rzp_live_or_test',
        },
      }),
    });

    const res = await sevaApi.createOrder({ amountRupees: 100 });
    expect(res.orderId).toBe('order_live_1');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://shabad-setu-app.vercel.app/api/v1/seva/create-order',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
