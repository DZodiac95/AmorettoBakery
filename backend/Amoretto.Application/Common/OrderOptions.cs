namespace Amoretto.Application.Common;

public class OrderOptions
{
    public decimal DeliveryFee { get; set; } = 30000;

    public int CakeMessageNoticeHours { get; set; } = 48;

    public string TimeZone { get; set; } = "Asia/Ho_Chi_Minh";
}
