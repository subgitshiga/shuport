<?php

namespace Tests\Unit;

use App\Support\Ai\PiiLeakBlockedException;
use App\Support\Ai\PiiMasker;
use PHPUnit\Framework\TestCase;

/**
 * 4.11 2.4 のマスキング（M-01〜M-05）と送る直前の残存検査（C-01・C-02・C-04）。
 * 値はすべて架空のもの。
 */
class PiiMaskerTest extends TestCase
{
    public function test_masks_email_phone_postal_address_and_school(): void
    {
        $text = '連絡先 taro.example@example.invalid / 03-1234-5678 / 〒100-0001 東京都千代田区架空町1丁目2番3号 / 架空大学 卒';

        $masked = (new PiiMasker)->mask($text, ['架空大学']);

        $this->assertSame('連絡先 [メールアドレス] / [電話番号] / [郵便番号] [住所] / [学校名] 卒', $masked);
    }

    public function test_school_names_match_after_nfkc_and_case_folding_and_longest_first(): void
    {
        $text = 'ＡＢＣ大学大学院と abc大学 に在籍';

        $masked = (new PiiMasker)->mask($text, ['ABC大学', 'ABC大学大学院']);

        $this->assertSame('[学校名]と [学校名] に在籍', $masked);
    }

    public function test_masking_is_idempotent(): void
    {
        $masker = new PiiMasker;
        $once = $masker->mask('090-1234-5678 と a@example.invalid と 架空大学', ['架空大学']);

        // UT-M-02：2回適用しても同じで、タグを二重に置換しない
        $this->assertSame($once, $masker->mask($once, ['架空大学']));
    }

    public function test_plain_job_description_is_left_as_is(): void
    {
        $text = '【募集要項】年間休日120日、月給25万円、2026年4月入社。勤務地は東京都内の本社。';

        $this->assertSame($text, (new PiiMasker)->mask($text, []));
    }

    public function test_assert_safe_passes_masked_text(): void
    {
        $masker = new PiiMasker;
        $masked = $masker->mask('03-1234-5678 架空大学', ['架空大学']);

        $masker->assertSafe($masked, ['架空大学'], ['secret-login-id']);

        $this->addToAssertionCount(1);
    }

    public function test_assert_safe_blocks_remaining_pattern(): void
    {
        $this->expectExceptionObject(new PiiLeakBlockedException('C-01'));

        (new PiiMasker)->assertSafe('電話は 03-1234-5678 です', [], []);
    }

    public function test_assert_safe_blocks_remaining_school_name(): void
    {
        $this->expectExceptionObject(new PiiLeakBlockedException('C-01'));

        (new PiiMasker)->assertSafe('架空大学の出身', ['架空大学'], []);
    }

    public function test_assert_safe_blocks_login_secret(): void
    {
        $this->expectExceptionObject(new PiiLeakBlockedException('C-02'));

        (new PiiMasker)->assertSafe('マイページIDは SecretUser01 です', [], ['secretuser01']);
    }

    public function test_assert_safe_blocks_long_digit_run(): void
    {
        $this->expectExceptionObject(new PiiLeakBlockedException('C-04'));

        (new PiiMasker)->assertSafe('番号 12345678901234567890', [], []);
    }
}
