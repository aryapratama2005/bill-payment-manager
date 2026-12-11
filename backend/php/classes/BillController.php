<?php
declare(strict_types=1);

/**
 * Controller AJAX — satu endpoint, dibedakan lewat ?action=
 */
final class BillController
{
    private SettingRepository $settings;
    private CustomerRepository $customers;
    private BillRepository $bills;
    private AssetRepository $assets;

    public function __construct(private PDO $db)
    {
        $this->settings = new SettingRepository($db);
        $this->customers = new CustomerRepository($db);
        $this->bills = new BillRepository($db);
        $this->assets = new AssetRepository($db);
    }

    public function handle(string $action, array $body)
    {
        switch ($action) {
            case 'bootstrap':
                return [
                    'settings'  => $this->settings->all(),
                    'customers' => $this->customers->all(),
                    'bills'     => $this->bills->all(),
                    'assets'    => $this->assets->all(),
                ];
            case 'saveSettings':
                $this->settings->save($body);
                return true;
            case 'saveCustomer':
                $this->customers->save($body);
                return true;
            case 'deleteCustomer':
                $this->customers->delete((string)($body['id'] ?? ''));
                return true;
            case 'saveBill':
                $this->bills->save($body);
                return true;
            case 'deleteBill':
                $this->bills->delete((string)($body['id'] ?? ''));
                return true;
            case 'saveAsset':
                $this->assets->save((string)($body['id'] ?? ''), (string)($body['data'] ?? ''));
                return true;
            case 'deleteAsset':
                $this->assets->delete((string)($body['id'] ?? ''));
                return true;
            case 'import':
                return $this->import($body);
            case 'reset':
                $this->reset();
                return true;
            default:
                throw new InvalidArgumentException('Action tidak dikenal: ' . $action);
        }
    }

    private function reset(): void
    {
        $this->db->exec('SET FOREIGN_KEY_CHECKS = 0');
        foreach (['payments', 'bills', 'customers', 'assets', 'settings'] as $t) $this->db->exec("DELETE FROM $t");
        $this->db->exec('SET FOREIGN_KEY_CHECKS = 1');
    }

    private function import(array $data): bool
    {
        if (!isset($data['bills'], $data['customers']) || !is_array($data['bills'])) {
            throw new InvalidArgumentException('Format backup tidak valid');
        }
        $this->reset();
        $this->settings->save($data['settings'] ?? []);
        foreach ($data['assets'] ?? [] as $id => $img) $this->assets->save((string)$id, (string)$img);
        foreach ($data['customers'] as $c) $this->customers->save($c);
        foreach ($data['bills'] as $b) $this->bills->save($b);
        return true;
    }
}
