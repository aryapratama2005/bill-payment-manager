<?php
declare(strict_types=1);

/**
 * Base repository dengan helper umum.
 */
abstract class Repository
{
    public function __construct(protected PDO $db) {}

    protected static function nullIfEmpty($v)
    {
        return ($v === '' || $v === null) ? null : $v;
    }

    protected static function dt(?string $iso): ?string
    {
        if (!$iso) return date('Y-m-d H:i:s');
        $t = strtotime($iso);
        return $t ? date('Y-m-d H:i:s', $t) : date('Y-m-d H:i:s');
    }
}

final class SettingRepository extends Repository
{
    public function all(): array
    {
        $row = $this->db->query("SELECT `value` FROM settings WHERE `key` = 'app'")->fetch();
        return $row ? (json_decode($row['value'], true) ?: []) : [];
    }

    public function save(array $settings): void
    {
        $st = $this->db->prepare("INSERT INTO settings (`key`, `value`) VALUES ('app', :v) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)");
        $st->execute([':v' => json_encode($settings, JSON_UNESCAPED_UNICODE)]);
    }
}

final class CustomerRepository extends Repository
{
    private const FIELDS = ['name', 'company', 'wa', 'phone', 'email', 'address', 'city', 'province', 'country', 'note'];

    public function all(): array
    {
        $rows = $this->db->query('SELECT * FROM customers ORDER BY updated_at DESC')->fetchAll();
        return array_map(static function (array $r) {
            $r['createdAt'] = $r['created_at'] ? date('c', strtotime($r['created_at'])) : '';
            $r['updatedAt'] = $r['updated_at'] ? date('c', strtotime($r['updated_at'])) : '';
            unset($r['created_at'], $r['updated_at']);
            foreach ($r as $k => $v) if ($v === null) $r[$k] = '';
            return $r;
        }, $rows);
    }

    public function save(array $c): void
    {
        if (empty($c['id']) || trim((string)($c['name'] ?? '')) === '') {
            throw new InvalidArgumentException('Customer id dan nama wajib diisi');
        }
        $cols = implode(', ', self::FIELDS);
        $ph = implode(', ', array_map(fn($f) => ':' . $f, self::FIELDS));
        $upd = implode(', ', array_map(fn($f) => "$f = VALUES($f)", self::FIELDS));
        $sql = "INSERT INTO customers (id, $cols, created_at, updated_at) VALUES (:id, $ph, :created_at, :updated_at)
                ON DUPLICATE KEY UPDATE $upd, updated_at = VALUES(updated_at)";
        $params = [':id' => $c['id'], ':created_at' => self::dt($c['createdAt'] ?? null), ':updated_at' => self::dt($c['updatedAt'] ?? null)];
        foreach (self::FIELDS as $f) $params[':' . $f] = self::nullIfEmpty($c[$f] ?? null);
        $this->db->prepare($sql)->execute($params);
    }

    public function delete(string $id): void
    {
        $this->db->prepare('DELETE FROM customers WHERE id = ?')->execute([$id]);
    }
}

final class BillRepository extends Repository
{
    private const STATUSES = ['DRAFT', 'MENUNGGU', 'BELUM_LUNAS', 'SEBAGIAN', 'LUNAS', 'JATUH_TEMPO', 'DIBATALKAN', 'REFUND'];

    public function all(): array
    {
        $rows = $this->db->query('SELECT data FROM bills ORDER BY created_date DESC, created_time DESC')->fetchAll();
        return array_values(array_filter(array_map(fn($r) => json_decode($r['data'], true), $rows)));
    }

    public function save(array $b): void
    {
        if (empty($b['id']) || empty($b['number'])) throw new InvalidArgumentException('Bill id dan nomor wajib diisi');
        if (!in_array($b['type'] ?? '', ['PAY', 'INV'], true)) throw new InvalidArgumentException('Jenis bill tidak valid');
        if (!in_array($b['status'] ?? '', self::STATUSES, true)) throw new InvalidArgumentException('Status bill tidak valid');
        if (trim((string)($b['customer']['name'] ?? '')) === '') throw new InvalidArgumentException('Nama customer wajib diisi');

        $dup = $this->db->prepare('SELECT id FROM bills WHERE number = ? AND id <> ?');
        $dup->execute([$b['number'], $b['id']]);
        if ($dup->fetch()) throw new InvalidArgumentException('Nomor bill sudah dipakai');

        $sum = $b['_summary'] ?? [];
        unset($b['_summary']);

        $customerId = self::nullIfEmpty($b['customerId'] ?? null);
        if ($customerId) {
            $chk = $this->db->prepare('SELECT 1 FROM customers WHERE id = ?');
            $chk->execute([$customerId]);
            if (!$chk->fetch()) $customerId = null;
        }

        $this->db->beginTransaction();
        try {
            $sql = 'INSERT INTO bills (id, type, number, customer_id, customer_name, customer_wa, customer_email, status, currency,
                        created_date, created_time, due_date, pay_date, pay_time, grand_total, paid_total, balance, data, created_at, updated_at)
                    VALUES (:id, :type, :number, :cid, :cname, :cwa, :cemail, :status, :currency,
                        :cdate, :ctime, :due, :pdate, :ptime, :grand, :paid, :balance, :data, :created_at, :updated_at)
                    ON DUPLICATE KEY UPDATE type = VALUES(type), number = VALUES(number), customer_id = VALUES(customer_id),
                        customer_name = VALUES(customer_name), customer_wa = VALUES(customer_wa), customer_email = VALUES(customer_email),
                        status = VALUES(status), currency = VALUES(currency), created_date = VALUES(created_date), created_time = VALUES(created_time),
                        due_date = VALUES(due_date), pay_date = VALUES(pay_date), pay_time = VALUES(pay_time), grand_total = VALUES(grand_total),
                        paid_total = VALUES(paid_total), balance = VALUES(balance), data = VALUES(data), updated_at = VALUES(updated_at)';
            $this->db->prepare($sql)->execute([
                ':id' => $b['id'], ':type' => $b['type'], ':number' => $b['number'],
                ':cid' => $customerId, ':cname' => $b['customer']['name'] ?? null,
                ':cwa' => self::nullIfEmpty($b['customer']['wa'] ?? null), ':cemail' => self::nullIfEmpty($b['customer']['email'] ?? null),
                ':status' => $b['status'], ':currency' => substr((string)($b['currency'] ?? 'IDR'), 0, 3),
                ':cdate' => self::nullIfEmpty($b['createdDate'] ?? null), ':ctime' => self::nullIfEmpty($b['createdTime'] ?? null),
                ':due' => self::nullIfEmpty($b['dueDate'] ?? null), ':pdate' => self::nullIfEmpty($b['payDate'] ?? null),
                ':ptime' => self::nullIfEmpty($b['payTime'] ?? null),
                ':grand' => (float)($sum['grand'] ?? 0), ':paid' => (float)($sum['paid'] ?? 0), ':balance' => (float)($sum['balance'] ?? 0),
                ':data' => json_encode($b, JSON_UNESCAPED_UNICODE),
                ':created_at' => self::dt($b['createdAt'] ?? null), ':updated_at' => self::dt($b['updatedAt'] ?? null),
            ]);

            // sinkron tabel payments
            $this->db->prepare('DELETE FROM payments WHERE bill_id = ?')->execute([$b['id']]);
            $ins = $this->db->prepare('INSERT INTO payments (id, bill_id, amount, pay_date, pay_time, method, note) VALUES (?,?,?,?,?,?,?)');
            foreach (($b['payments'] ?? []) as $p) {
                $ins->execute([
                    $p['id'], $b['id'], (float)($p['amount'] ?? 0), self::nullIfEmpty($p['date'] ?? null),
                    self::nullIfEmpty($p['time'] ?? null), $p['method'] ?? null, $p['note'] ?? null,
                ]);
            }
            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function delete(string $id): void
    {
        $this->db->prepare('DELETE FROM bills WHERE id = ?')->execute([$id]);
    }
}

final class AssetRepository extends Repository
{
    public function all(): array
    {
        $out = [];
        foreach ($this->db->query('SELECT id, data FROM assets') as $r) $out[$r['id']] = $r['data'];
        return $out;
    }

    public function save(string $id, string $data): void
    {
        if (!preg_match('/^[a-z0-9_]{1,64}$/i', $id)) throw new InvalidArgumentException('ID asset tidak valid');
        if (!preg_match('#^data:image/(png|jpe?g|gif|webp|svg\+xml);base64,#', $data)) throw new InvalidArgumentException('Data gambar tidak valid');
        $this->db->prepare('INSERT INTO assets (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')->execute([$id, $data]);
    }

    public function delete(string $id): void
    {
        $this->db->prepare('DELETE FROM assets WHERE id = ?')->execute([$id]);
    }
}
