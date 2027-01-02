import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { describeError } from '@/data/store';
import { payWithUpi } from '@/features/autofill';
import { AmountPad } from '@/features/parts';
import { todayKey } from '@/lib/dates';
import { formatINR, keypadToPaise } from '@/lib/money';
import { parseUpiCode, upiPayLink, type UpiCode, type UpiOutcome } from '@/lib/upi';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Button, Chip, InlineError, ScreenHeader } from '@/ui/kit';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useUi } from '@/ui/uiStore';

type Answer = { outcome: UpiOutcome; status: string };
type CameraState = 'starting' | 'ready' | 'failed';

/** How long the finder waits with nothing found before it offers help. */
const SLOW_MS = 8000;

const ASK: Record<UpiOutcome, { title: string; body: string }> = {
  paid: { title: 'Your UPI app says it went through.', body: 'Log it so today stays right.' },
  failed: {
    title: 'Your UPI app did not take the payment.',
    body: 'UPI apps often refuse a payment that another app starts, mostly to personal codes. You can still pay by scanning the code inside your UPI app, then come back here and log it.',
  },
  pending: { title: 'Your UPI app says it is still processing.', body: 'Log it now, or wait and add it once you know.' },
  unknown: {
    title: 'Did it go through?',
    body: 'Your UPI app did not say either way. If it refused, scan the code inside the UPI app, pay there, then come back here and log it.',
  },
};

/**
 * Scan a UPI QR code, type the amount, approve it in a UPI app, then log it. Pennary only fills
 * in the payment: the UPI app shows the payee, asks for the PIN and moves the money.
 */
export default function ScanToPay() {
  const theme = useTheme();
  const openSheet = useUi((s) => s.openSheet);
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState<UpiCode | null>(null);
  const [wrongCode, setWrongCode] = useState(false);
  const [amount, setAmount] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState<CameraState>('starting');
  const [cameraTry, setCameraTry] = useState(0);
  const [torch, setTorch] = useState(false);
  const [slow, setSlow] = useState(false);

  const scanning = code === null && camera === 'ready';
  useEffect(() => {
    if (!scanning) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [scanning]);

  const paise = code?.fixed ? code.amount : keypadToPaise(amount);
  const payee = code ? code.name || code.address : '';

  const pay = async () => {
    if (!code || busy) return;
    setBusy(true);
    setError(null);
    try {
      setAnswer(await payWithUpi(upiPayLink(code, paise)));
    } catch (e: unknown) {
      setError(describeError(e));
    }
    setBusy(false);
  };

  const log = () => {
    openSheet({ kind: 'expense', prefill: { amount: paise, note: payee, day: todayKey(), smsId: '', paidWith: 'upi' } });
    router.replace('/');
  };

  const scanAgain = () => {
    setCode(null);
    setAmount('');
    setAnswer(null);
    setError(null);
    setWrongCode(false);
    setSlow(false);
    setTorch(false);
    setCamera('starting');
  };

  let body;
  if (code && answer) {
    const ask = ASK[answer.outcome];
    body = (
      <View style={styles.step} accessibilityLiveRegion="polite">
        <Text variant="title">{ask.title}</Text>
        <Text color="inkSoft">{formatINR(paise, { paise: true })} to {payee}. {ask.body}</Text>
        <Text variant="caption" color="inkSoft">
          {answer.status ? `The UPI app reported: ${answer.status}` : 'The UPI app reported nothing back.'}
        </Text>
        {answer.outcome === 'failed' ? (
          <>
            <Button label="Try a different UPI app" onPress={() => setAnswer(null)} />
            <Button label={`I paid it in my UPI app. Log ${formatINR(paise, { paise: true })}`} kind="quiet" onPress={log} />
            <Button label="Leave it" kind="quiet" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Button label={`Yes, log ${formatINR(paise, { paise: true })}`} onPress={log} />
            <Button label="No, it was not paid" kind="quiet" onPress={() => setAnswer(null)} />
          </>
        )}
      </View>
    );
  } else if (code) {
    body = (
      <View style={styles.step}>
        <View style={[styles.payee, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Text variant="caption" color="inkSoft">Paying</Text>
          <Text variant="heading" numberOfLines={2}>{payee}</Text>
          {code.name ? <Text variant="caption" color="inkSoft" numberOfLines={1}>{code.address}</Text> : null}
          <Text variant="caption" color="inkSoft">This name comes from the code. Check the name your UPI app shows before you enter your PIN.</Text>
        </View>
        {code.fixed ? (
          <Text variant="title" center>{formatINR(paise, { paise: true })}</Text>
        ) : (
          <AmountPad text={amount} onChange={setAmount} />
        )}
        {code.fixed ? <Text variant="caption" color="inkSoft" center>The code sets this amount.</Text> : null}
        <InlineError text={error} />
        <Button label={busy ? 'Waiting for your UPI app' : paise > 0 ? `Pay ${formatINR(paise, { paise: true })} in a UPI app` : 'Type the amount'} disabled={paise === 0 || busy} onPress={() => void pay()} />
        <Button label="Scan a different code" kind="quiet" onPress={scanAgain} />
      </View>
    );
  } else if (permission === null) {
    body = (
      <View style={styles.step} accessibilityLiveRegion="polite">
        <Text color="inkSoft">Checking the camera.</Text>
      </View>
    );
  } else if (!permission.granted) {
    body = (
      <View style={styles.step}>
        <Text variant="title">Scan a UPI code</Text>
        <Text color="inkSoft">
          Pennary reads the code, you type the amount, and your UPI app takes the payment. When you come back it is ready to log. The camera is used only on this screen and nothing is recorded.
        </Text>
        {!permission.canAskAgain ? (
          <Text color="inkSoft">The camera is blocked for Pennary. Allow it in your phone settings, then come back.</Text>
        ) : (
          <Button label="Allow the camera" onPress={() => void requestPermission()} />
        )}
      </View>
    );
  } else if (camera === 'failed') {
    body = (
      <View style={styles.step} accessibilityLiveRegion="polite">
        <Text variant="title">The camera did not start</Text>
        <Text color="inkSoft">Another app may be using it. Close that app and try again. You can also pay in your UPI app and add the expense by hand.</Text>
        <Button
          label="Try the camera again"
          onPress={() => {
            setCamera('starting');
            setCameraTry((n) => n + 1);
          }}
        />
        <Button label="Add the expense by hand" kind="quiet" onPress={() => { openSheet({ kind: 'expense' }); router.replace('/'); }} />
      </View>
    );
  } else {
    body = (
      <View style={styles.step}>
        <View style={[styles.finder, { borderColor: theme.line, backgroundColor: theme.sunken }]}>
          <CameraView
            key={cameraTry}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            onCameraReady={() => setCamera('ready')}
            onMountError={() => setCamera('failed')}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              const found = parseUpiCode(data);
              if (found) setCode(found);
              else if (!wrongCode) setWrongCode(true);
            }}
          />
        </View>
        <Text center color="inkSoft" accessibilityLiveRegion="polite">
          {camera === 'starting'
            ? 'Starting the camera.'
            : wrongCode
              ? 'That code is not a UPI payment code. Point at the one the shop or person uses for UPI.'
              : slow
                ? 'No code found yet. Hold the phone steady, about a hand away, with the whole code inside the square.'
                : 'Point the camera at a UPI QR code.'}
        </Text>
        {camera === 'ready' ? (
          <View style={styles.tools}>
            <Chip label={torch ? 'Light on' : 'Light off'} selected={torch} onPress={() => setTorch(!torch)} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Scan and pay" onBack={() => router.back()} />
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: { gap: space.lg, marginTop: space.lg },
  payee: { padding: space.lg, borderRadius: radius.card, borderWidth: 1, gap: 2 },
  tools: { flexDirection: 'row', justifyContent: 'center' },
  finder: { aspectRatio: 1, borderRadius: radius.card, borderWidth: 1, overflow: 'hidden' },
});
